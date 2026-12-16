// TagWorks Notes boards: the board model and its sync rules. Pure functions only;
// storage lives in store.ts, the network in boards-client.ts, the database in
// supabase/migrations/202612160001_notes_boards.sql.
//
// A board shows the notes that carry the tag with its name: board "업무" shows
// every note tagged #업무, so nothing has to be picked one by one. Renaming a
// board shows the notes with the new name's tag; the notes are never changed.
// To take a note off a board, remove the tag from the note.
//
// A card is a note's column on one board (board id + note id → status), kept
// apart from the note's body and tags. A note without a card is in "To do".
// The card belongs to the board id, so renaming a board back finds the same
// columns again. Moving a card only records its column; nothing else runs.
// A later API can call these same functions.

import { classifyTag, type Tag } from "../tags";

export const BOARD_STATUSES = ["todo", "in_progress", "in_review", "done"] as const;
export type CardStatus = (typeof BOARD_STATUSES)[number];

export const MAX_BOARD_NAME = 60;
/** Boards one account may keep (the database function refuses more). */
export const MAX_BOARDS = 100;

export interface Board {
  id: string;
  name: string;
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export interface BoardCard {
  boardId: string;
  noteId: string;
  status: CardStatus;
  /** When the card was last moved (not when the note was edited). */
  updatedAt: string;
}

export function isCardStatus(value: unknown): value is CardStatus {
  return typeof value === "string" && (BOARD_STATUSES as readonly string[]).includes(value);
}

/** Trims and folds spaces; "" when nothing is left. */
export function cleanBoardName(name: string): string {
  return name.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_BOARD_NAME).trim();
}

/**
 * The tag a board collects, read literally ("#" + name): "업무" → #업무,
 * "@민수" → the person @민수, and "내일" stays the word, never a date.
 */
export function boardTag(name: string): Tag | null {
  return classifyTag(`#${name}`, { today: "1970-01-01" });
}

/** Returns null for an empty name. */
export function createBoard(name: string, id: string, now: Date = new Date()): Board | null {
  const clean = cleanBoardName(name);
  if (!clean || !boardTag(clean)) return null;
  const at = now.toISOString();
  return { id, name: clean, createdAt: at, updatedAt: at };
}

/** Returns null for an empty name, the same board when nothing changes. */
export function renameBoard(board: Board, name: string, now: Date = new Date()): Board | null {
  const clean = cleanBoardName(name);
  if (!clean || !boardTag(clean)) return null;
  return clean === board.name ? board : { ...board, name: clean, updatedAt: now.toISOString() };
}

/** Oldest first, so a new board goes to the end of the list. */
export function sortBoards(boards: readonly Board[]): Board[] {
  return [...boards].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

/** One card per note per board. */
export function cardId(boardId: string, noteId: string): string {
  return JSON.stringify([boardId, noteId]);
}

/** Moves a note to a column of a board; the same card when it is already there. */
export function setCardStatus(
  current: BoardCard | undefined, boardId: string, noteId: string, status: CardStatus, now: Date = new Date(),
): BoardCard | undefined {
  if ((current?.status ?? "todo") === status && (current || status === "todo")) return current;
  return { boardId, noteId, status, updatedAt: now.toISOString() };
}

export interface BoardItem<T> { note: T; status: CardStatus; card?: BoardCard }
export interface BoardColumn<T> { status: CardStatus; items: BoardItem<T>[] }

/** True when the note carries the board's tag. */
export function onBoard(note: { tags: readonly string[] }, board: Pick<Board, "name">): boolean {
  const key = boardTag(board.name)?.key.toLocaleLowerCase();
  return Boolean(key) && note.tags.some((tag) => tag.toLocaleLowerCase() === key);
}

/**
 * The board's four columns: every note with the board's tag, in its column
 * ("To do" when never moved). Most recently moved or edited first.
 */
export function boardColumns<T extends { id: string; updatedAt: string; tags: readonly string[] }>(
  board: Board,
  notes: readonly T[],
  cards: ReadonlyMap<string, BoardCard>,
): BoardColumn<T>[] {
  const columns = BOARD_STATUSES.map((status) => ({ status, items: [] as BoardItem<T>[] }));
  const key = boardTag(board.name)?.key.toLocaleLowerCase();
  if (!key) return columns;
  for (const note of notes) {
    if (!note.tags.some((tag) => tag.toLocaleLowerCase() === key)) continue;
    const card = cards.get(cardId(board.id, note.id));
    const status = card?.status ?? "todo";
    columns[BOARD_STATUSES.indexOf(status)].items.push({ note, status, card });
  }
  const at = (item: BoardItem<T>) => (item.card && item.card.updatedAt > item.note.updatedAt ? item.card.updatedAt : item.note.updatedAt);
  for (const column of columns) column.items.sort((a, b) => at(b).localeCompare(at(a)) || a.note.id.localeCompare(b.note.id));
  return columns;
}

// ---- Sync ---------------------------------------------------------------------
//
// Same rules as the notes (sync.ts): a device sends what it changed and pulls
// rows newer than the last revision it saw; for the same board or card the
// newer updatedAt wins. Boards and cards travel on their own endpoint
// (/api/notes/boards), so the notes sync contract is unchanged.

export const BOARD_SYNC_BATCH_MAX = 200;
export const BOARD_SYNC_PAGE_LIMIT = 500;
export const BOARD_SYNC_BODY_LIMIT = 256 * 1024;

/** A local change waiting to be sent. key is "board:<id>" or "card:" + cardId(board, note). */
export interface BoardPending {
  key: string;
  updatedAt: string;
}

export const boardKey = (id: string) => `board:${id}`;
export const cardKey = (boardId: string, noteId: string) => `card:${cardId(boardId, noteId)}`;

export function boardPending(board: Board): BoardPending {
  return { key: boardKey(board.id), updatedAt: board.updatedAt };
}

export function cardPending(card: BoardCard): BoardPending {
  return { key: cardKey(card.boardId, card.noteId), updatedAt: card.updatedAt };
}

export interface BoardSyncPush {
  cursor: number;
  boards: Board[];
  cards: BoardCard[];
}

export interface BoardSyncResponse {
  applied: number;
  rejected: { kind: "board" | "card"; id: string; reason: "invalid" | "limit" }[];
  boards: Board[];
  cards: BoardCard[];
  cursor: number;
  more: boolean;
}

/** What to send for the pending list (entries whose record vanished are skipped). */
export function pendingToBoardChanges(
  pending: readonly BoardPending[],
  boards: ReadonlyMap<string, Board>,
  cards: ReadonlyMap<string, BoardCard>,
): { boards: Board[]; cards: BoardCard[] } {
  const out = { boards: [] as Board[], cards: [] as BoardCard[] };
  for (const item of pending) {
    if (item.key.startsWith("board:")) {
      const board = boards.get(item.key.slice(6));
      if (board) out.boards.push(board);
    } else if (item.key.startsWith("card:")) {
      const card = cards.get(item.key.slice(5)); // cards are keyed by cardId
      if (card) out.cards.push(card);
    }
  }
  return out;
}

/** Splits changes into requests of at most 200 items (boards first). */
export function batchBoardChanges(changes: { boards: Board[]; cards: BoardCard[] }, max = BOARD_SYNC_BATCH_MAX): { boards: Board[]; cards: BoardCard[] }[] {
  const all = [...changes.boards.map((board) => ({ board })), ...changes.cards.map((card) => ({ card }))];
  const batches: { boards: Board[]; cards: BoardCard[] }[] = [];
  for (let start = 0; start < all.length; start += max) {
    const slice = all.slice(start, start + max);
    batches.push({
      boards: slice.flatMap((item) => ("board" in item ? [item.board] : [])),
      cards: slice.flatMap((item) => ("card" in item ? [item.card] : [])),
    });
  }
  return batches;
}

const stamp = (value: string) => Date.parse(value);

export interface BoardRemotePlan {
  boards: Board[];
  cards: BoardCard[];
  /** Pending entries settled by the server's copy: drop them if still at this updatedAt. */
  settle: BoardPending[];
}

/**
 * Decides what pulled rows do on this device. A row replaces the local copy
 * unless this device holds a newer change that is still waiting to be sent.
 * Cards are keyed by board and note, so a note never shows up twice on a board.
 */
export function planRemoteBoards(
  rows: { boards: readonly Board[]; cards: readonly BoardCard[] },
  /** cards keyed by cardId(boardId, noteId). */
  local: { boards: ReadonlyMap<string, Board>; cards: ReadonlyMap<string, BoardCard> },
  pending: ReadonlyMap<string, BoardPending>,
): BoardRemotePlan {
  const plan: BoardRemotePlan = { boards: [], cards: [], settle: [] };
  const consider = <T extends { updatedAt: string }>(key: string, row: T, current: T | undefined, same: (a: T, b: T) => boolean, out: T[]) => {
    const waiting = pending.get(key);
    const localStamp = waiting?.updatedAt ?? current?.updatedAt;
    if (localStamp && stamp(localStamp) > stamp(row.updatedAt)) return;
    if (waiting) plan.settle.push(waiting);
    if (!current || stamp(current.updatedAt) !== stamp(row.updatedAt) || !same(current, row)) out.push(row);
  };
  for (const row of rows.boards) {
    consider(boardKey(row.id), row, local.boards.get(row.id), (a, b) => a.name === b.name, plan.boards);
  }
  for (const row of rows.cards) {
    consider(cardKey(row.boardId, row.noteId), row, local.cards.get(cardId(row.boardId, row.noteId)), (a, b) => a.status === b.status, plan.cards);
  }
  return plan;
}

// ---- Validation (server, and rows pulled from it) -------------------------------

export class InvalidBoardSyncRequest extends Error {}

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/;
const CONTROL = /[\u0000-\u001f\u007f]/;

function validId(value: unknown): value is string {
  return typeof value === "string" && value.length >= 1 && value.length <= 100 && !CONTROL.test(value);
}

export function readBoard(value: unknown): Board {
  const item = value as Partial<Board> | null;
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new InvalidBoardSyncRequest("Each board must be an object.");
  if (!validId(item.id)) throw new InvalidBoardSyncRequest("Invalid board id.");
  if (typeof item.updatedAt !== "string" || !ISO.test(item.updatedAt)) throw new InvalidBoardSyncRequest("Invalid updatedAt.");
  const name = typeof item.name === "string" ? cleanBoardName(item.name) : "";
  if (!name || name !== item.name) throw new InvalidBoardSyncRequest("Invalid board name.");
  const createdAt = typeof item.createdAt === "string" && ISO.test(item.createdAt) ? item.createdAt : item.updatedAt;
  return { id: item.id, name, createdAt, updatedAt: item.updatedAt };
}

export function readCard(value: unknown): BoardCard {
  const item = value as Partial<BoardCard> | null;
  if (!item || typeof item !== "object" || Array.isArray(item)) throw new InvalidBoardSyncRequest("Each card must be an object.");
  if (!validId(item.noteId)) throw new InvalidBoardSyncRequest("Invalid note id.");
  if (!validId(item.boardId)) throw new InvalidBoardSyncRequest("Invalid board id.");
  if (!isCardStatus(item.status)) throw new InvalidBoardSyncRequest("Invalid status.");
  if (typeof item.updatedAt !== "string" || !ISO.test(item.updatedAt)) throw new InvalidBoardSyncRequest("Invalid updatedAt.");
  return { boardId: item.boardId, noteId: item.noteId, status: item.status, updatedAt: item.updatedAt };
}

/** Validates a POST /api/notes/boards body: { cursor, boards, cards }. */
export function parseBoardSyncPush(value: unknown): BoardSyncPush {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidBoardSyncRequest("Expected an object.");
  const body = value as { cursor?: unknown; boards?: unknown; cards?: unknown };
  const cursor = body.cursor ?? 0;
  if (typeof cursor !== "number" || !Number.isSafeInteger(cursor) || cursor < 0) throw new InvalidBoardSyncRequest("Invalid cursor.");
  const boards = body.boards ?? [];
  const cards = body.cards ?? [];
  if (!Array.isArray(boards) || !Array.isArray(cards) || boards.length + cards.length > BOARD_SYNC_BATCH_MAX) {
    throw new InvalidBoardSyncRequest("Invalid changes.");
  }
  return { cursor, boards: boards.map(readBoard), cards: cards.map(readCard) };
}
