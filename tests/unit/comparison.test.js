import test from "node:test";
import assert from "node:assert/strict";
import { analyze } from "../../src/analysis/analyze.js";
import { comparisonRows } from "../../src/ui/comparison.js";

test("A/B differences follow B minus A and omit short scores", () => {
  const a = analyze("Die Maus.");
  const b = analyze("Die Maus rennt.");
  assert.deepEqual(comparisonRows(a, b)[0], ["Wörter", "2", "3", "+1"]);
  assert.equal(comparisonRows(b, a)[0][3], "-1");
  assert.ok(!comparisonRows(a, b).some(([label]) => label.includes("Score")));
});
test("technical findings remain separate from comparable scores", () => {
  const a = analyze("Die Maus rennt. ".repeat(30));
  const b = analyze("Die Ma%EF%B8%8Fus rennt. ".repeat(30));
  const rows = comparisonRows(a, b);
  assert.equal(rows.at(-2)[3], "+30");
  assert.equal(rows.at(-1)[3], "0");
  assert.match(rows.at(-1)[0], /Score/);
});
