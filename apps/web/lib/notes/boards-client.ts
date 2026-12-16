// TagWorks Notes boards: browser side of account sync. Runs after the notes sync
// (sync-client.ts) for the same account; see boards.ts for the rules.

import {
  batchBoardChanges, cardId, cardKey, pendingToBoardChanges, planRemoteBoards, readBoard, readCard, type BoardPending, type BoardSyncResponse,
} from "./boards";
import { applyRemoteBoards, getBoardCursor, getSyncState, loadBoardPending, loadBoards, settleBoardPending } from "./store";

const ENDPOINT = "/api/notes/boards";
const MAX_ROUNDS = 1000;

export type BoardSyncOutcome =
  | { status: "ok"; changed: boolean; limited: number }
  | { status: "signed-out" | "other-account" | "offline" | "error" };

class Stop extends Error {
  constructor(readonly outcome: Exclude<BoardSyncOutcome, { status: "ok" }>) { super(outcome.status); }
}

async function post(owner: string, body: unknown): Promise<BoardSyncResponse> {
  let response: Response;
  try {
    response = await fetch(ENDPOINT, {
      method: "POST",
      credentials: "same-origin",
      cache: "no-store",
      headers: { "content-type": "application/json", "x-tagworks-notes-owner": owner },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Stop({ status: "offline" });
  }
  if (response.status === 401) throw new Stop({ status: "signed-out" });
  if (response.status === 409) throw new Stop({ status: "other-account" });
  if (!response.ok) throw new Stop({ status: "error" });
  const data = await response.json() as BoardSyncResponse;
  // Rows from the server go through the same checks as rows sent to it.
  return { ...data, boards: data.boards.map(readBoard), cards: data.cards.map(readCard) };
}

async function syncOnce(owner: string): Promise<BoardSyncOutcome> {
  const state = await getSyncState();
  if (!state.enabled || state.owner !== owner) return { status: "ok", changed: false, limited: 0 };
  let cursor = await getBoardCursor();
  const [local, pending] = await Promise.all([loadBoards(), loadBoardPending()]);
  const pendingByKey = new Map(pending.map((item) => [item.key, item]));
  const changes = pendingToBoardChanges(
    pending,
    new Map(local.boards.map((board) => [board.id, board])),
    new Map(local.cards.map((card) => [cardId(card.boardId, card.noteId), card])),
  );
  const batches = batchBoardChanges(changes);

  let changed = false;
  let limited = 0;
  let more = true;
  for (let round = 0; (round < batches.length || more) && round < MAX_ROUNDS; round += 1) {
    const batch = batches[round] ?? { boards: [], cards: [] };
    const response = await post(owner, { cursor, ...batch });
    // Only new boards can hit the plan limit; those stay queued.
    const kept = new Set(response.rejected.filter((item) => item.reason === "limit" && item.kind === "board").map((item) => `board:${item.id}`));
    limited += kept.size;
    const sent = [...batch.boards.map((board) => `board:${board.id}`), ...batch.cards.map((card) => cardKey(card.boardId, card.noteId))];
    await settleBoardPending(sent.filter((key) => !kept.has(key))
      .map((key) => pendingByKey.get(key)).filter((item): item is BoardPending => Boolean(item)));

    const [current, currentPending] = await Promise.all([loadBoards(), loadBoardPending()]);
    const plan = planRemoteBoards(
      response,
      { boards: new Map(current.boards.map((board) => [board.id, board])), cards: new Map(current.cards.map((card) => [cardId(card.boardId, card.noteId), card])) },
      new Map(currentPending.map((item) => [item.key, item])),
    );
    cursor = Number(response.cursor);
    more = response.more;
    await applyRemoteBoards(plan, cursor);
    changed ||= plan.boards.length > 0 || plan.cards.length > 0;
  }
  return { status: "ok", changed, limited };
}

let running: Promise<BoardSyncOutcome> | null = null;
let again = false;

/** Sends this device's board changes and pulls the account's. Overlapping calls fold into one more run. */
export function runBoardSync(owner: string): Promise<BoardSyncOutcome> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    let outcome: BoardSyncOutcome = { status: "ok", changed: false, limited: 0 };
    let changed = false;
    try {
      do {
        again = false;
        outcome = await syncOnce(owner);
        if (outcome.status === "ok") changed ||= outcome.changed;
      } while (again && outcome.status === "ok");
      return outcome.status === "ok" ? { ...outcome, changed } : outcome;
    } catch (error) {
      return error instanceof Stop ? error.outcome : { status: "error" } as const;
    } finally {
      running = null;
    }
  })();
  return running;
}
