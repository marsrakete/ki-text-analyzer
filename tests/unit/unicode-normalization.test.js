import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../../src/analysis/analyze.js";
import { sampleText } from "../../src/content/reference-data.js";

test("statistics ignore raw and encoded markers", () => {
  const clean = analyze(sampleText.split(" ").slice(0, 51).join(" ")).analysisText;
  const { uni, ...expected } = analyze(clean);
  assert.equal(uni.length, 0);
  for (const marker of [
    "\u200b", "\u200d", "\ufe0f", "%EF%B8%8F", "%ef%b8%8f",
    "\u034f", "\u200e", "\u200f", "\ufe00", "\ufe0e",
    "\u{e0100}", "\u{e01ef}", "\u{e007f}", "%CD%8F",
  ]) {
    const { uni: hits, ...actual } = analyze(clean.slice(0, 2) + marker + clean.slice(2));
    assert.deepEqual(actual, expected);
    assert.equal(hits.length, 1);
    assert.equal(hits[0].char, marker);
  }
});

test("original offsets, emoji context and selective decoding", () => {
  const r = analyze("\ufeff🐦❤️%EF%B8%8F\u00a0A%20B%ZZ\u202fC");
  assert.deepEqual(r.uni.map((hit) => hit.index), [0, 4, 5, 14, 23]);
  assert.equal(r.uni[1].contextual, true);
  assert.equal(r.uni[2].contextual, false);
  assert.equal(r.uni[2].label, "URL:VS16");
  assert.equal(r.analysisText, "🐦❤ A%20B%ZZ C");
  assert.equal(analyze("👩‍💻").uni[0].contextual, true);
  assert.equal(analyze("a\ufe0f").uni[0].contextual, false);
  assert.equal(analyze("\u200b").analysisText, "");
});
