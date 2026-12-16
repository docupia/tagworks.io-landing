import assert from "node:assert/strict";
import test from "node:test";
import {
  batchBoardChanges, boardColumns, boardTag, cardId, cleanBoardName, createBoard, InvalidBoardSyncRequest, onBoard, parseBoardSyncPush,
  pendingToBoardChanges, planRemoteBoards, renameBoard, setCardStatus, sortBoards, type Board, type BoardCard,
} from "../lib/notes/boards";

const T1 = new Date("2026-12-16T01:00:00.000Z");
const T2 = new Date("2026-12-16T02:00:00.000Z");
const T3 = new Date("2026-12-16T03:00:00.000Z");
const note = (id: string, tags: string[], updatedAt = "2026-12-01T00:00:00.000Z") => ({ id, body: id, tags, updatedAt });
const cards = (list: BoardCard[]) => new Map(list.map((card) => [cardId(card.boardId, card.noteId), card]));
const ids = (column: { items: { note: { id: string } }[] }) => column.items.map((item) => item.note.id);

test("board names are trimmed; an empty name makes no board", () => {
  assert.equal(cleanBoardName("  업무   보드 \n"), "업무 보드");
  assert.equal(createBoard("   ", "b1", T1), null);
  assert.equal(cleanBoardName("x".repeat(80)).length, 60);
  assert.deepEqual(createBoard(" Work ", "b1", T1), { id: "b1", name: "Work", createdAt: T1.toISOString(), updatedAt: T1.toISOString() });
});

test("a board collects the notes tagged with its name, read literally", () => {
  assert.equal(boardTag("업무")?.key, "업무");
  assert.equal(boardTag("Work")?.key, "work");
  assert.equal(boardTag("@민수")?.kind, "person");
  assert.equal(boardTag("내일")?.kind, "plain", "a board named 내일 is the word, not a date");
  const board = createBoard("Work", "b1", T1)!;
  assert.equal(onBoard(note("a", ["work"]), board), true, "tag keys are stored lowercase");
  assert.equal(onBoard(note("b", ["works"]), board), false);
  const columns = boardColumns(board, [note("a", ["work", "@sam"]), note("b", ["home"]), note("c", ["work"])], new Map());
  assert.deepEqual(columns.map((column) => column.status), ["todo", "in_progress", "in_review", "done"]);
  assert.deepEqual(ids(columns[0]).sort(), ["a", "c"], "never moved: To do");
});

test("moving a note records only its column on that board", () => {
  assert.equal(setCardStatus(undefined, "b1", "n1", "todo", T1), undefined, "To do needs no card");
  const card = setCardStatus(undefined, "b1", "n1", "in_review", T1)!;
  assert.deepEqual(card, { boardId: "b1", noteId: "n1", status: "in_review", updatedAt: T1.toISOString() });
  assert.equal(setCardStatus(card, "b1", "n1", "in_review", T2), card, "same column: unchanged");
  assert.deepEqual(setCardStatus(card, "b1", "n1", "todo", T2), { boardId: "b1", noteId: "n1", status: "todo", updatedAt: T2.toISOString() });
});

test("columns: one card per note per board, most recently moved or edited first", () => {
  const work = createBoard("Work", "b1", T1)!;
  const home = createBoard("Home", "b2", T1)!;
  const notes = [note("a", ["work", "home"]), note("b", ["work"], "2026-12-10T00:00:00.000Z"), note("c", ["work"])];
  const moved = cards([
    { boardId: "b1", noteId: "a", status: "done", updatedAt: T2.toISOString() },
    { boardId: "b1", noteId: "c", status: "done", updatedAt: T3.toISOString() },
    { boardId: "b1", noteId: "gone", status: "done", updatedAt: T3.toISOString() },
  ]);
  const columns = boardColumns(work, notes, moved);
  assert.deepEqual(ids(columns[0]), ["b"]);
  assert.deepEqual(ids(columns[3]), ["c", "a"], "deleted notes are left out");
  // The same note on another board keeps its own column there.
  assert.deepEqual(ids(boardColumns(home, notes, moved)[0]), ["a"]);
});

test("renaming shows the new name's notes; renaming back finds the same columns", () => {
  const board = createBoard("Work", "b1", T1)!;
  const notes = [note("a", ["work"]), note("b", ["office"])];
  const moved = cards([{ boardId: "b1", noteId: "a", status: "in_progress", updatedAt: T2.toISOString() }]);
  const renamed = renameBoard(board, "Office", T2)!;
  assert.equal(renamed.id, "b1");
  assert.deepEqual(boardColumns(renamed, notes, moved).flatMap(ids), ["b"]);
  const back = renameBoard(renamed, "Work", T3)!;
  assert.deepEqual(ids(boardColumns(back, notes, moved)[1]), ["a"]);
  assert.equal(renameBoard(board, "Work", T2), board, "same name: unchanged");
  assert.equal(renameBoard(board, " ", T2), null);
});

test("boards sort oldest first", () => {
  const a = createBoard("B", "2", T2)!;
  const b = createBoard("A", "1", T1)!;
  assert.deepEqual(sortBoards([a, b]).map((board) => board.id), ["1", "2"]);
});

test("pending board changes become the boards and cards to send, in batches", () => {
  const board = createBoard("Work", "b1", T1)!;
  const card = setCardStatus(undefined, "b1", "n1", "done", T1)!;
  const changes = pendingToBoardChanges(
    [{ key: "board:b1", updatedAt: board.updatedAt }, { key: `card:${cardId("b1", "n1")}`, updatedAt: card.updatedAt }, { key: `card:${cardId("b1", "gone")}`, updatedAt: card.updatedAt }],
    new Map([["b1", board]]), cards([card]),
  );
  assert.deepEqual(changes, { boards: [board], cards: [card] });
  const many = { boards: [board], cards: Array.from({ length: 250 }, (_, i) => setCardStatus(undefined, "b1", `n${i}`, "done", T1)!) };
  assert.deepEqual(batchBoardChanges(many).map((batch) => batch.boards.length + batch.cards.length), [200, 51]);
});

test("pulled rows: newer server rows win, a newer local change is kept, the echo adds nothing", () => {
  const local: Board = createBoard("Work", "b1", T2)!;
  const localCard = setCardStatus(undefined, "b1", "n1", "done", T3)!;
  const waiting = new Map([[`card:${cardId("b1", "n1")}`, { key: `card:${cardId("b1", "n1")}`, updatedAt: localCard.updatedAt }]]);
  const plan = planRemoteBoards(
    {
      boards: [{ ...local, name: "Old", updatedAt: T1.toISOString() }, { id: "b2", name: "Home", createdAt: T1.toISOString(), updatedAt: T1.toISOString() }],
      cards: [
        { boardId: "b1", noteId: "n1", status: "in_progress", updatedAt: T2.toISOString() },
        { boardId: "b2", noteId: "n1", status: "todo", updatedAt: T2.toISOString() },
      ],
    },
    { boards: new Map([["b1", local]]), cards: cards([localCard]) },
    waiting,
  );
  assert.deepEqual(plan.boards.map((board) => board.id), ["b2"]);
  assert.deepEqual(plan.cards.map((card) => card.boardId), ["b2"], "the local move is kept; the other board's card arrives");
  const echo = planRemoteBoards({ boards: [], cards: [localCard] }, { boards: new Map(), cards: cards([localCard]) }, waiting);
  assert.deepEqual(echo.cards, []);
  assert.equal(echo.settle.length, 1);
});

test("the server accepts only well-formed boards and cards", () => {
  const ok = parseBoardSyncPush({
    cursor: 3,
    boards: [{ id: "b1", name: "Work", createdAt: T1.toISOString(), updatedAt: T1.toISOString() }],
    cards: [{ boardId: "b1", noteId: "n1", status: "todo", updatedAt: T1.toISOString() }],
  });
  assert.equal(ok.cursor, 3);
  assert.deepEqual(parseBoardSyncPush({}), { cursor: 0, boards: [], cards: [] });
  const bad = [
    { cursor: -1 },
    { boards: [{ id: "b1", name: " ", updatedAt: T1.toISOString() }] },
    { boards: [{ id: "b1", name: " padded ", updatedAt: T1.toISOString() }] },
    { cards: [{ boardId: null, noteId: "n1", status: "todo", updatedAt: T1.toISOString() }] },
    { cards: [{ boardId: "b1", noteId: "n1", status: "later", updatedAt: T1.toISOString() }] },
    { cards: [{ boardId: "b1", noteId: "", status: "todo", updatedAt: T1.toISOString() }] },
    { cards: Array.from({ length: 201 }, (_, i) => ({ boardId: "b1", noteId: `n${i}`, status: "todo", updatedAt: T1.toISOString() })) },
  ];
  for (const body of bad) assert.throws(() => parseBoardSyncPush(body), InvalidBoardSyncRequest, JSON.stringify(body).slice(0, 80));
});
