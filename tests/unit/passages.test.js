import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../../src/analysis/analyze.js";
import { passages } from "../../src/analysis/passages.js";

test("source ranges survive removed markers and encoded spacing", () => {
  const text =
    "  🐦 In der heu%EF%B8%8Ftigen%C2%A0Zeit. Daher geht es gut. Daher geht es gut. Daher geht es gut. ";
  const { hits } = passages(text, analyze(text));
  const types = new Set(hits.map((hit) => hit.kind));
  assert.equal(types.size, 6);
  const phrase = hits.find((hit) => hit.kind === "phrase");
  assert.equal(
    text.slice(phrase.start, phrase.end),
    "In der heu%EF%B8%8Ftigen%C2%A0Zeit",
  );
  assert.equal(hits.filter((hit) => hit.kind === "opening").length, 3);
  assert.equal(hits.filter((hit) => hit.kind === "technical").length, 2);
});

test("local scores use the global heuristic without modifying results", () => {
  const text = "Ein Test mit fünf Wörtern. ".repeat(48);
  const global = analyze(text);
  const { windows } = passages(text, global);
  assert.deepEqual(
    windows.map((w) => [w.first, w.last]),
    [
      [1, 150],
      [76, 225],
      [151, 240],
    ],
  );
  for (const w of windows)
    assert.equal(w.score, analyze(text.slice(w.start, w.end)).score);
  assert.deepEqual(global, analyze(text));
});

test("no invented local values for short or empty text", () => {
  for (const text of ["", "🐦", "%EF%B8%8F", "kurz ".repeat(79)]) {
    assert.ok(
      passages(text, analyze(text)).windows.every((w) => w.score === undefined),
    );
  }
});
