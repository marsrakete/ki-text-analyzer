import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { evaluate, roc, modelIdentity } from "../../scripts/evaluate-corpus.js";

test("ROC respects ties and score direction", () => {
  assert.equal(roc([1], [1]).auc, 0.5);
  assert.equal(roc([2], [1]).auc, 0);
  assert.equal(roc([1, 2], [2, 3]).auc, 0.875);
  assert.throws(() => roc([], [3]));
});
test("archived comparisons retain only matched articles and approved rewrites", async () => {
  const report = await evaluate([]);
  assert.equal(report.comparisons.length, 2);
  for (const c of report.comparisons) {
    assert.equal(c.referenceN, 26);
    assert.equal(c.generatedN, 26);
    assert.equal(c.metrics.score.cutoffs[60].referenceCount, 10);
    assert.equal(c.metrics.score.cutoffs[60].generatedCount, 21);
    assert.equal(c.metrics.score.cutoffs[78].generatedCount, 0);
  }
});
test("private inputs use current rhetoric metrics and keep raw text out of reports", async () => {
  const dir = await mkdtemp(join(tmpdir(), "evaluation-"));
  try {
    const path = join(dir, "input.json");
    const records = [
      {
        id: "ref",
        kind: "human",
        verified: true,
        year: 2010,
        language: "de",
        source: "Test fixture",
        text: "Beispielsatz ohne reale Herkunft.",
      },
      {
        id: "prompt",
        kind: "free_generation",
        responses: [
          {
            provider: "test",
            model: "model",
            status: "accepted",
            generatedAt: "2026-01-01",
            text: "Die gute Nachricht ist: Wir testen heute ein Beispiel. ".repeat(
              4,
            ),
          },
        ],
      },
    ];
    await writeFile(path, JSON.stringify(records));
    const result = await evaluate([path]);
    assert.equal(result.comparisons[0].metrics.rhetoricPer100.auc, 1);
    assert.ok(!JSON.stringify(result).includes("Nachricht"));
    await assert.rejects(evaluate([path, path]), /Doppelter/);
    records[0].year = 2022;
    await writeFile(path, JSON.stringify(records));
    await assert.rejects(evaluate([path]), /Kontrollquelle/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("observation timestamps do not split model cohorts", () => {
  const model = { visibleLabel: "unknown", observedAt: "2026-10-15T10:00:00Z" };
  assert.deepEqual(modelIdentity(model), modelIdentity({ ...model, observedAt: "2026-10-15T10:30:00Z" }));
  assert.notDeepEqual(modelIdentity(model), modelIdentity({ ...model, exactVersion: "v2" }));
});
