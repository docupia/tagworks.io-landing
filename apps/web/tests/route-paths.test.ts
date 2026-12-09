import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

// Guards the 2026-12 move of the hosting screens under /hosting and the login
// screens under /account: no source file may still point at an old address
// (old ones only live in next.config.ts redirects and robots.txt).
const ROOT = join(__dirname, "..");
const OLD = /(?<![\w/.%-])\/(?:dashboard|billing|pricing|affiliates|contact|pages\/|login|signup)(?![\w-])/;
const DOUBLED = /\/hosting\/[\w-]+\/hosting\//;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

test("no source file links to a moved address", () => {
  const problems: string[] = [];
  for (const file of [...sourceFiles(join(ROOT, "app")), ...sourceFiles(join(ROOT, "components")), ...sourceFiles(join(ROOT, "lib"))]) {
    readFileSync(file, "utf8").split("\n").forEach((line, index) => {
      // String literals only: skip comments (not the "//" inside URLs) and API paths.
      const code = line.replace(/(^|\s)\/\/.*$/, "").replace(/\/api\/[\w/[\]-]*/g, "");
      for (const literal of code.match(/(["'`])(?:(?!\1)[^\\]|\\.)*\1/g) ?? []) {
        let decoded = literal;
        try {
          decoded = decodeURIComponent(literal); // "?next=%2Fhosting%2F…" is checked as a path too
        } catch {
          // not URI-encoded
        }
        if (OLD.test(decoded) || DOUBLED.test(decoded)) {
          problems.push(`${file.slice(ROOT.length + 1)}:${index + 1} ${literal.slice(0, 80)}`);
        }
      }
    });
  }
  assert.deepEqual(problems, []);
});
