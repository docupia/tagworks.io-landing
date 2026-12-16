import assert from "node:assert/strict";
import test from "node:test";
import {
  addCard, batchBoardChanges, boardColumns, cleanBoardName, createBoard, InvalidBoardSyncRequest, moveCard, notesOffBoard,
  parseBoardSyncPush, pendingToBoardChanges, planRemoteBoards, removeCard, renameBoard, sortBoards, type Board, type BoardCard,
} from "../lib/notes/boards";

const T1 = new Date("2026-12-16T01:00:00.000Z");
const T2 = new Date("2026-12-16T02:00:00.000Z");
const T3 = new Date("2026-12-16T03:00:00.000Z");
const note = (id: string, body = id) => ({ id, body, tags: [] as string[], updatedAt: "2026-12-01T00:00:00.000Z" });
const map = <K, V>(entries: [K, V][]) => new Map(entries);

test("board names are trimmed; an empty name makes no board", () => {
  assert.equal(cleanBoardName("  업무   보드 \n"), "업무 보드");
  assert.equal(createBoard("   ", "b1", T1), null);
  assert.equal(cleanBoardName("x".repeat(80)).length, 60);
  assert.deepEqual(createBoard(" Work ", "b1", T1), { id: "b1", name: "Work", createdAt: T1.toISOString(), updatedAt: T1.toISOString() });
});

test("renaming keeps the board id, so its cards stay", () => {
  const board = createBoard("Work", "b1", T1)!;
  const card = addCard(undefined, "n1", board.id, T1);
  const renamed = renameBoard(board, "Office", T2)!;
  assert.equal(renamed.id, "b1");
  assert.equal(renamed.name, "Office");
  assert.equal(renamed.updatedAt, T2.toISOString());
  assert.equal(renameBoard(board, "Work", T2), board, "same name: unchanged");
  assert.equal(renameBoard(board, " ", T2), null);
  const columns = boardColumns(renamed.id, [card], map([["n1", note("n1")]]));
  assert.equal(columns[0].items[0].note.id, "n1");
});

test("a note starts in To do, moves through the columns and can be taken off", () => {
  const added = addCard(undefined, "n1", "b1", T1);
  assert.deepEqual(added, { noteId: "n1", boardId: "b1", status: "todo", updatedAt: T1.toISOString() });
  assert.equal(addCard(added, "n1", "b1", T2), added, "adding again does not duplicate or reset");
  const moved = moveCard(added, "in_review", T2);
  assert.equal(moved.status, "in_review");
  assert.equal(moveCard(moved, "in_review", T3), moved);
  const removed = removeCard(moved, T3);
  assert.deepEqual(removed, { noteId: "n1", boardId: null, status: "todo", updatedAt: T3.toISOString() });
  assert.equal(moveCard(removed, "done", T3), removed, "a card off its board cannot move");
  // One board per note: adding to another board moves it there and starts over.
  assert.deepEqual(addCard(moved, "n1", "b2", T3), { noteId: "n1", boardId: "b2", status: "todo", updatedAt: T3.toISOString() });
});

test("columns show each note once, skip deleted notes and other boards", () => {
  const cards: BoardCard[] = [
    { noteId: "a", boardId: "b1", status: "todo", updatedAt: T1.toISOString() },
    { noteId: "b", boardId: "b1", status: "todo", updatedAt: T2.toISOString() },
    { noteId: "c", boardId: "b1", status: "done", updatedAt: T1.toISOString() },
    { noteId: "gone", boardId: "b1", status: "todo", updatedAt: T3.toISOString() },
    { noteId: "d", boardId: "b2", status: "todo", updatedAt: T1.toISOString() },
    { noteId: "e", boardId: null, status: "todo", updatedAt: T1.toISOString() },
  ];
  const notes = map(["a", "b", "c", "d", "e"].map((id) => [id, note(id)] as [string, ReturnType<typeof note>]));
  const columns = boardColumns("b1", cards, notes);
  assert.deepEqual(columns.map((column) => column.status), ["todo", "in_progress", "in_review", "done"]);
  assert.deepEqual(columns[0].items.map((item) => item.note.id), ["b", "a"], "most recently moved first");
  assert.deepEqual(columns[3].items.map((item) => item.note.id), ["c"]);
  assert.deepEqual(notesOffBoard([...notes.values()], map(cards.map((card) => [card.noteId, card]))).map((item) => item.id), ["e"]);
});

test("boards sort oldest first", () => {
  const a = createBoard("B", "2", T2)!;
  const b = createBoard("A", "1", T1)!;
  assert.deepEqual(sortBoards([a, b]).map((board) => board.id), ["1", "2"]);
});

test("pending board changes become the boards and cards to send, in batches", () => {
  const board = createBoard("Work", "b1", T1)!;
  const card = addCard(undefined, "n1", "b1", T1);
  const changes = pendingToBoardChanges(
    [{ key: "board:b1", updatedAt: board.updatedAt }, { key: "card:n1", updatedAt: card.updatedAt }, { key: "card:gone", updatedAt: card.updatedAt }],
    map([["b1", board]]), map([["n1", card]]),
  );
  assert.deepEqual(changes, { boards: [board], cards: [card] });
  const many = { boards: [board], cards: Array.from({ length: 250 }, (_, i) => addCard(undefined, `n${i}`, "b1", T1)) };
  const batches = batchBoardChanges(many);
  assert.deepEqual(batches.map((batch) => batch.boards.length + batch.cards.length), [200, 51]);
  assert.equal(batches[0].boards.length, 1);
});

test("pulled rows: newer server rows win, a newer local change is kept, equal rows change nothing", () => {
  const local: Board = createBoard("Work", "b1", T2)!;
  const localCard = moveCard(addCard(undefined, "n1", "b1", T1), "done", T3);
  const plan = planRemoteBoards(
    {
      boards: [{ ...local, name: "Old", updatedAt: T1.toISOString() }, { id: "b2", name: "Home", createdAt: T1.toISOString(), updatedAt: T1.toISOString() }],
      cards: [
        { noteId: "n1", boardId: "b1", status: "in_progress", updatedAt: T2.toISOString() },
        { noteId: "n2", boardId: "b2", status: "todo", updatedAt: T2.toISOString() },
      ],
    },
    { boards: map([["b1", local]]), cards: map([["n1", localCard]]) },
    map([["card:n1", { key: "card:n1", updatedAt: localCard.updatedAt }]]),
  );
  assert.deepEqual(plan.boards.map((board) => board.id), ["b2"], "older remote name does not replace a newer local rename");
  assert.deepEqual(plan.cards.map((card) => card.noteId), ["n2"], "the local move to Done is kept");
  assert.deepEqual(plan.settle, []);

  // The same card coming back from the server (another device, or our own echo) does not add a second card.
  const echo = planRemoteBoards({ boards: [], cards: [localCard] }, { boards: new Map(), cards: map([["n1", localCard]]) },
    map([["card:n1", { key: "card:n1", updatedAt: localCard.updatedAt }]]));
  assert.deepEqual(echo.cards, []);
  assert.deepEqual(echo.settle, [{ key: "card:n1", updatedAt: localCard.updatedAt }]);

  // A newer move from another device replaces the local card.
  const newer = { ...localCard, status: "in_review" as const, updatedAt: "2026-12-16T04:00:00.000Z" };
  assert.deepEqual(planRemoteBoards({ boards: [], cards: [newer] }, { boards: new Map(), cards: map([["n1", localCard]]) }, new Map()).cards, [newer]);
});

test("the server accepts only well-formed boards and cards", () => {
  const ok = parseBoardSyncPush({
    cursor: 3,
    boards: [{ id: "b1", name: "Work", createdAt: T1.toISOString(), updatedAt: T1.toISOString() }],
    cards: [{ noteId: "n1", boardId: null, status: "todo", updatedAt: T1.toISOString() }],
  });
  assert.equal(ok.cursor, 3);
  assert.equal(ok.cards[0].boardId, null);
  assert.deepEqual(parseBoardSyncPush({}), { cursor: 0, boards: [], cards: [] });
  const bad = [
    { cursor: -1 },
    { boards: [{ id: "b1", name: " ", updatedAt: T1.toISOString() }] },
    { boards: [{ id: "b1", name: " padded ", updatedAt: T1.toISOString() }] },
    { cards: [{ noteId: "n1", boardId: "b1", status: "later", updatedAt: T1.toISOString() }] },
    { cards: [{ noteId: "", boardId: "b1", status: "todo", updatedAt: T1.toISOString() }] },
    { cards: [{ noteId: "n1", boardId: "b1", status: "todo", updatedAt: "yesterday" }] },
    { cards: Array.from({ length: 201 }, (_, i) => ({ noteId: `n${i}`, boardId: "b1", status: "todo", updatedAt: T1.toISOString() })) },
  ];
  for (const body of bad) assert.throws(() => parseBoardSyncPush(body), InvalidBoardSyncRequest, JSON.stringify(body).slice(0, 80));
});
