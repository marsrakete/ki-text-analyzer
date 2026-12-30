import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../../src/analysis/analyze.js";
import { confidenceInfo } from "../../src/analysis/scoring.js";
import { basisSummary, scorePath } from "../../src/ui/basis.js";

test("no automatic credit for absent technical or punctuation findings", () => {
  for (const s of ["Hallo", "Ha\u200bllo", "Hallo!", "❤️"]) {
    const basis = confidenceInfo(analyze(s));
    assert.equal(basis.groups, 0);
    assert.equal(basis.checks.length, 9);
  }
});
test("length correction and displayed calculation match actual scoring", () => {
  for (const [length, factor] of [
    [79, 0.45],
    [80, 0.7],
    [149, 0.7],
    [150, 1],
  ]) {
    const result = analyze("Daher. ".repeat(length));
    assert.equal(result.adjustedScore, 50 + (result.rawScore - 50) * factor);
    assert.equal(
      result.score,
      Math.min(95, Math.max(5, Math.round(result.adjustedScore))),
    );
    assert.ok(scorePath(result).endsWith(result.score + "/100"));
    assert.equal(
      basisSummary(result, confidenceInfo(result)).includes("Längenkorrektur"),
      length === 150,
    );
  }
});
test("coverage requires length and sufficient checks", () => {
  const r = analyze(
    "Die Katze und der Hund sind in dem Garten.\n\n".repeat(60),
  );
  assert.equal(confidenceInfo(r).label, "hoch");
  assert.equal(confidenceInfo(analyze("Wort ".repeat(510))).label, "niedrig");
});
