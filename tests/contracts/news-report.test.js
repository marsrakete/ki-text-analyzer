import test from "node:test";
import assert from "node:assert/strict";
import {
  readFile,
  writeFile,
  mkdir,
  mkdtemp,
  rm,
  readdir,
} from "node:fs/promises";
import { join, resolve, basename } from "node:path";
import { promisify } from "node:util";
import { execFile } from "node:child_process";
import * as reportModule from "../../scripts/news-tests/report.js";
const { buildNewsReport } = reportModule;
const execute = promisify(execFile);

/** Build controlled paired observations; fixtures never represent actual model outputs.
 * @param {number} index Unique article index.
 * @param {number} originalScore Original point value.
 * @param {number} rewriteScore Rewrite point value.
 * @param {string} status Review state.
 * @returns {object} Independent record with a compatible analysis-code fingerprint. */
function record(
  index,
  originalScore = 50,
  rewriteScore = 60,
  status = "accepted",
) {
  const id = index.toString(16).padStart(64, "0");
  return {
    id,
    source: { source: "test", title: "Test | <script> Titel" },
    original: {
      text: "PRIVATE_ORIGINAL",
      analysis: {
        score: originalScore,
        wordCount: 100,
        sourceFingerprint: "v1",
      },
    },
    rewrites: [
      {
        provider: "gemini",
        status,
        text: "PRIVATE_REWRITE",
        model: { visibleLabel: "Testmodell" },
        analysis: {
          score: rewriteScore,
          wordCount: 100 + index * 10,
          sourceFingerprint: "v1",
        },
      },
    ],
  };
}

/** Build a manifest for independent article fixtures.
 * @param {object[]} records Valid article records.
 * @param {string[]} providers Configured provider identifiers.
 * @returns {object} Manifest mapping references without source text. */
function manifest(records, providers = ["gemini"]) {
  return {
    config: { providers: providers.map((id) => ({ id })) },
    articles: records.map((row) => ({
      id: row.id,
      source: row.source.source,
      title: row.source.title,
    })),
  };
}

test("report module exposes a documented single-function contract", () => {
  assert.deepEqual(Object.keys(reportModule), ["buildNewsReport"]);
});

test("paired means, ties, negative differences and overlapping score ranges remain exact", () => {
  const records = [record(1, 50, 60), record(2, 60, 60), record(3, 70, 60)];
  const before = JSON.stringify(records);
  const report = buildNewsReport(manifest(records), records, {
    now: "2026-10-15",
    top: 2,
  });
  const group = report.groups[0];
  assert.equal(group.count, 3);
  assert.equal(group.original.mean, 60);
  assert.equal(group.rewrite.mean, 60);
  assert.equal(group.difference.mean, 0);
  assert.equal(group.difference.median, 0);
  assert.deepEqual([group.higher, group.equal, group.lower], [1, 1, 1]);
  assert.equal(group.higherPercent, 100 / 3);
  assert.deepEqual(group.overlap, { min: 60, max: 60 });
  assert.ok(Math.abs(group.lengthDifferenceCorrelation + 1) < 1e-12);
  assert.equal(report.smallestDifferences[0].difference, -10);
  assert.equal(report.largestDifferences[0].difference, 10);
  assert.equal(report.coverage.includedPairs, 3);
  assert.equal(JSON.stringify(records), before);
  assert.doesNotMatch(
    JSON.stringify(report),
    /PRIVATE_ORIGINAL|PRIVATE_REWRITE/,
  );
});

test("review filter is applied after duplicate selection and code versions never mix", () => {
  const first = record(1),
    second = record(2, 10, 90, "unreviewed"),
    third = record(3);
  first.rewrites.push({
    ...first.rewrites[0],
    status: "unreviewed",
    analysis: { ...first.rewrites[0].analysis, score: 80 },
  });
  third.original.analysis.sourceFingerprint = "v2";
  third.rewrites[0].analysis.sourceFingerprint = "v2";
  const records = [first, second, third];
  const all = buildNewsReport(manifest(records), records);
  assert.equal(all.coverage.capturedCells, 3);
  assert.equal(all.coverage.duplicateAnswerCells, 1);
  assert.equal(all.groups.length, 2);
  assert.equal(
    all.pairs.find((pair) => pair.articleId === first.id).rewriteScore,
    80,
  );
  const accepted = buildNewsReport(manifest(records), records, {
    reviewStatus: "accepted",
  });
  assert.equal(accepted.pairs.length, 1);
  assert.equal(accepted.pairs[0].articleId, third.id);
  assert.equal(accepted.coverage.excludedByReviewFilter, 2);
  const pending = buildNewsReport(manifest(records), records, {
    reviewStatus: "unreviewed",
  });
  assert.equal(pending.pairs.length, 2);
});

test("coverage separates open, failed and skipped combinations, missing files and invalid analyses", () => {
  const a = record(1),
    b = record(2),
    c = record(3),
    d = record(4),
    e = record(5),
    f = record(6);
  a.rewrites = [];
  b.rewrites[0] = { provider: "gemini", status: "failed" };
  c.rewrites[0] = { provider: "gemini", status: "skipped" };
  d.rewrites[0].analysis.score = "60";
  e.rewrites[0].analysis.sourceFingerprint = "different";
  f.loadError = "Missing file";
  const records = [a, b, c, d, e, f];
  const report = buildNewsReport(
    manifest(records, ["gemini", "chatgpt"]),
    records,
  );
  assert.equal(report.coverage.expectedProviderCells, 12);
  assert.equal(report.coverage.pendingCells, 8);
  assert.equal(report.coverage.failedCells, 1);
  assert.equal(report.coverage.skippedCells, 1);
  assert.equal(report.coverage.capturedCells, 2);
  assert.equal(report.coverage.includedPairs, 0);
  assert.deepEqual(
    new Set(report.issues.map((issue) => issue.code)),
    new Set(["missing_analysis", "version_mismatch", "unreadable_article"]),
  );
});

test("empty groups, unknown versions and constant series are explicit rather than false measurements", () => {
  assert.deepEqual(buildNewsReport(manifest([]), []).groups, []);
  const unknown = record(1);
  delete unknown.original.analysis.sourceFingerprint;
  delete unknown.rewrites[0].analysis.sourceFingerprint;
  const result = buildNewsReport(manifest([unknown]), [unknown]);
  assert.equal(result.groups[0].sourceFingerprint, null);
  assert.equal(result.groups[0].lengthDifferenceCorrelation, null);
  assert.equal(result.groups[0].overlap, null);
  assert.equal(result.issues[0].code, "unknown_version");
  const rows = [record(1), record(2), record(3)];
  assert.equal(
    buildNewsReport(manifest(rows), rows).groups[0].lengthDifferenceCorrelation,
    null,
  );
  rows[0].rewrites.push(null);
  assert.ok(
    buildNewsReport(manifest(rows), rows).issues.some(
      (issue) => issue.code === "invalid_attempt",
    ),
  );
});

test("invalid inputs and duplicate manifest/provider identifiers fail loudly", () => {
  assert.throws(() => buildNewsReport(null, []));
  assert.throws(() => buildNewsReport(manifest([]), [], { top: 0 }));
  assert.throws(() =>
    buildNewsReport(manifest([]), [], { reviewStatus: "unknown" }),
  );
  const a = record(1);
  assert.throws(() => buildNewsReport(manifest([a, a]), [a]));
  assert.throws(() => buildNewsReport(manifest([a]), [a, a]));
  assert.throws(() =>
    buildNewsReport(manifest([a], ["gemini", "gemini"]), [a]),
  );
});

test("report CLI writes private text-free templates without modifying its source files", async () => {
  const parent = resolve(".tools/news-tests/runs");
  await mkdir(parent, { recursive: true });
  const directory = await mkdtemp(join(parent, "report-test-"));
  const item = record(1);
  const run = manifest([item]);
  await mkdir(join(directory, "articles"));
  const inputs = new Map([
    [join(directory, "run.json"), JSON.stringify(run)],
    [join(directory, "articles", item.id + ".json"), JSON.stringify(item)],
  ]);
  for (const [path, text] of inputs) {
    await writeFile(path, text);
  }
  try {
    const { stdout } = await execute(process.execPath, [
      "scripts/news-tests/report-cli.js",
      "--run",
      basename(directory),
    ]);
    assert.match(stdout, /Berichte gespeichert/);
    const markdown = await readFile(
      join(directory, "reports/auswertung-all.md"),
      "utf8",
    );
    const json = JSON.parse(
      await readFile(join(directory, "reports/auswertung-all.json"), "utf8"),
    );
    assert.equal(json.groups[0].count, 1);
    assert.match(markdown, /Test \\\| &lt;script&gt; Titel/);
    assert.doesNotMatch(
      markdown,
      /\{\{\w+\}\}|PRIVATE_ORIGINAL|PRIVATE_REWRITE/,
    );
    for (const [path, text] of inputs) {
      assert.equal(await readFile(path, "utf8"), text);
    }
    await execute(process.execPath, [
      "scripts/news-tests/report-cli.js",
      "--run",
      basename(directory),
      "--review",
      "unreviewed",
    ]);
    const empty = JSON.parse(
      await readFile(
        join(directory, "reports/auswertung-unreviewed.json"),
        "utf8",
      ),
    );
    assert.equal(empty.groups.length, 0);
    await assert.rejects(
      execute(process.execPath, [
        "scripts/news-tests/report-cli.js",
        "--run",
        "../outside",
      ]),
    );
    await assert.rejects(
      execute(process.execPath, [
        "scripts/news-tests/report-cli.js",
        "--run",
        basename(directory),
        "--top",
        "NaN",
      ]),
    );
    assert.equal((await readdir(join(directory, "reports"))).length, 4);
  } finally {
    assert.ok(
      resolve(directory).startsWith(parent + "/") ||
        resolve(directory).startsWith(parent + "\\"),
    );
    await rm(directory, { recursive: true });
  }
});
