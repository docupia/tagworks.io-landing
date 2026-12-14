import assert from "node:assert/strict";
import test from "node:test";
import { buildDirectory, directorySuggestions, typedDirectoryName } from "../lib/notes/directory";

const notes = [
  { id: "a", updatedAt: "2026-12-10T01:00:00.000Z", tags: ["@민수", "📍강남역", "여행"] },
  { id: "b", updatedAt: "2026-12-12T01:00:00.000Z", tags: ["@민수", "@지영"] },
  { id: "c", updatedAt: "2026-12-11T01:00:00.000Z", tags: ["📍강남역", "📍판교"] },
];

test("people and places are gathered from tags, most recently used first", () => {
  const people = buildDirectory(notes, "person");
  assert.deepEqual(people.map((entry) => [entry.label, entry.notes.map((note) => note.id)]), [["@민수", ["b", "a"]], ["@지영", ["b"]]]);
  const places = buildDirectory(notes, "place");
  assert.deepEqual(places.map((entry) => [entry.name, entry.notes.length]), [["강남역", 2], ["판교", 1]]);
});

test("typing @ or a place prefix suggests known names, prefix matches first", () => {
  const people = buildDirectory(notes, "person");
  assert.deepEqual(typedDirectoryName("@민"), { kind: "person", text: "민" });
  assert.deepEqual(typedDirectoryName("장소: 강"), { kind: "place", text: "강" });
  assert.deepEqual(typedDirectoryName("📍"), { kind: "place", text: "" });
  assert.equal(typedDirectoryName("여행"), null);
  assert.deepEqual(directorySuggestions(people, "영").map((entry) => entry.name), ["지영"]);
  assert.deepEqual(directorySuggestions(people, "", new Set(["@민수"])).map((entry) => entry.name), ["지영"]);
});
