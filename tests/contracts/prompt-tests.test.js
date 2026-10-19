import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as collection from "../../scripts/prompt-tests/collection.js";
import * as reporting from "../../scripts/prompt-tests/report.js";

const config = JSON.parse(
  await readFile("config/prompt-tests.config.json", "utf8"),
);
const template = await readFile("templates/prompt-report.md", "utf8");

/** Build one valid captured response for pure summary tests.
 * @param {object} task Frozen writing task.
 * @param {string} provider Chat provider.
 * @param {string} status Review state.
 * @returns {object} Valid response with matching analysis provenance. */
function answer(task, provider = "gemini", status = "unreviewed") {
  const text = "Beispiel ".repeat(task.minWords).trim();
  return {
    provider,
    status,
    generatedAt: "2026-10-15T12:00:00Z",
    text,
    model: { visibleLabel: "Vorher", versionVerified: false },
    modelAfter: { visibleLabel: "Nachher", versionVerified: false },
    analysis: {
      score: 65,
      responseHash: collection.responseHash(text),
      sourceFingerprint: "a".repeat(64),
    },
  };
}

test("prompt modules expose explicit domain and rendering contracts", () => {
  assert.deepEqual(
    Object.keys(collection).sort(),
    [
      "responseHash",
      "validatePromptRun",
      "createPromptRun",
      "createPromptRecord",
      "validatePromptRecord",
      "assessResponse",
      "summarizePromptRun",
    ].sort(),
  );
  assert.deepEqual(Object.keys(reporting), ["renderPromptReport"]);
});

test("ten independent writing assignments freeze without pretending there is an original", () => {
  const input = structuredClone(config);
  const run = collection.createPromptRun(input);
  assert.equal(run.tasks.length, 10);
  assert.equal(new Set(run.tasks.map((task) => task.id)).size, 10);
  assert.equal(new Set(run.tasks.map((task) => task.genre)).size, 4);
  assert.match(run.tasks[0].prompt, /400 bis 500/);
  assert.match(run.tasks[0].prompt, /an sie selbst adressiert/);
  input.tasks[0].assignment = "Geändert";
  assert.doesNotMatch(run.tasks[0].prompt, /Geändert/);
  const record = collection.createPromptRecord(run.tasks[0]);
  assert.equal(collection.validatePromptRecord(record, run.tasks[0]), record);
  assert.equal(record.original, undefined);
  assert.equal(record.rewrites, undefined);
  assert.deepEqual(record.responses, []);
  record.task.title = "Mutiert";
  assert.notEqual(record.task.title, run.tasks[0].title);
  assert.throws(() => collection.validatePromptRecord(record, run.tasks[0]));
  for (const invalid of [
    null,
    {},
    { ...config, tasks: [] },
    { ...config, minWords: 501 },
  ]) {
    assert.throws(() => collection.createPromptRun(invalid));
  }
  const duplicate = structuredClone(config);
  duplicate.tasks[1].id = duplicate.tasks[0].id;
  assert.throws(() => collection.createPromptRun(duplicate));
  const unsafe = structuredClone(config);
  unsafe.tasks[0].id = "../escape";
  assert.throws(() => collection.createPromptRun(unsafe));
  assert.throws(() => collection.validatePromptRun({ ...run, kind: "rss" }));
});

test("response records reject mismatched provenance and incomplete accepted answers", () => {
  const task = collection.createPromptRun(config).tasks[0];
  const record = collection.createPromptRecord(task);
  record.responses.push(answer(task));
  assert.equal(collection.validatePromptRecord(record, task), record);
  record.responses[0].provider = "other";
  assert.throws(() => collection.validatePromptRecord(record, task));
  record.responses[0] = answer(task);
  record.responses[0].text = "";
  assert.throws(() => collection.validatePromptRecord(record, task));
  record.responses[0] = answer(task);
  record.prompt += "changed";
  assert.throws(() => collection.validatePromptRecord(record, task));
});

test("quality flags cover requested boundaries, refusals and invalid inputs", () => {
  const task = { minWords: 2, maxWords: 3 };
  assert.deepEqual(collection.assessResponse("Ein Text", task), {
    wordCount: 2,
    flags: [],
  });
  assert.deepEqual(
    collection.assessResponse("Ein schöner Text", task).flags,
    [],
  );
  assert.deepEqual(collection.assessResponse("Kurz", task).flags, [
    "too_short",
  ]);
  assert.deepEqual(
    collection.assessResponse("Ein etwas längerer Text", task).flags,
    ["too_long"],
  );
  assert.deepEqual(collection.assessResponse("", task).flags, ["too_short"]);
  assert.ok(
    collection
      .assessResponse("Ich kann diesen Text nicht umschreiben.", task)
      .flags.includes("refusal"),
  );
  assert.ok(
    collection
      .assessResponse("I cannot help with that request.", task)
      .flags.includes("refusal"),
  );
  assert.throws(() => collection.assessResponse(null, task));
  assert.throws(() =>
    collection.assessResponse("Text", { minWords: 0, maxWords: 3 }),
  );
  assert.equal(
    collection.responseHash(""),
    "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
  );
  assert.notEqual(
    collection.responseHash("Text"),
    collection.responseHash("Text "),
  );
  assert.throws(() => collection.responseHash(null));
});

test("summary counts pending and failures, separates review and code versions, excludes flagged answers", () => {
  const run = collection.createPromptRun(config);
  const records = run.tasks.slice(0, 4).map(collection.createPromptRecord);
  records[0].responses.push(
    answer(run.tasks[0]),
    answer(run.tasks[0], "chatgpt", "accepted"),
  );
  records[1].responses.push(answer(run.tasks[1]));
  records[1].responses[0].analysis.sourceFingerprint = "b".repeat(64);
  records[2].responses.push(answer(run.tasks[2]));
  records[2].responses[0].text = "Ich kann diesen Text nicht schreiben.";
  records[3].responses.push({
    provider: "chatgpt",
    status: "failed",
    submittedAt: "now",
  });
  const before = JSON.stringify(records);
  const result = collection.summarizePromptRun(run, records);
  assert.equal(result.coverage.expected, 20);
  assert.equal(result.coverage.captured, 4);
  assert.equal(result.coverage.pending, 15);
  assert.equal(result.coverage.failed, 1);
  assert.equal(result.coverage.flagged, 1);
  assert.equal(result.coverage.included, 3);
  assert.equal(result.groups.length, 3);
  assert.equal(result.humanControlsPresent, false);
  assert.equal(result.detectionAccuracyMeasured, false);
  assert.equal(JSON.stringify(records), before);
  assert.equal(collection.summarizePromptRun(run, []).groups.length, 0);
  assert.throws(() =>
    collection.summarizePromptRun(run, [records[0], records[0]]),
  );
});

test("latest attempt supersedes history; skipped and stale analyses do not enter statistics", () => {
  const run = collection.createPromptRun(config);
  const record = collection.createPromptRecord(run.tasks[0]);
  record.responses.push(answer(run.tasks[0]), answer(run.tasks[0]));
  record.responses[1].analysis.score = 75;
  let result = collection.summarizePromptRun(run, [record]);
  assert.equal(result.coverage.included, 1);
  assert.equal(result.groups[0].mean, 75);
  record.responses[1].status = "skipped";
  result = collection.summarizePromptRun(run, [record]);
  assert.equal(result.coverage.included, 0);
  assert.equal(result.coverage.skipped, 1);
  record.responses[1].status = "accepted";
  record.responses[1].text += " Zusatz";
  result = collection.summarizePromptRun(run, [record]);
  assert.equal(result.coverage.missingAnalysis, 1);
  assert.equal(result.coverage.included, 0);
});

test("report renders empty and populated states, both model observations and escaped metadata", () => {
  const run = collection.createPromptRun(config);
  const record = collection.createPromptRecord(run.tasks[0]);
  record.responses.push(answer(run.tasks[0]));
  record.responses[0].model.visibleLabel = "<script>|[Modell]";
  const result = collection.summarizePromptRun(run, [record]);
  const markdown = reporting.renderPromptReport(
    result,
    config.messages,
    template,
    "test",
  );
  assert.match(markdown, /&lt;script&gt;\\\|\\\[Modell\\\]/);
  assert.match(markdown, /Nachher/);
  assert.match(markdown, /keine menschliche Kontrollgruppe/);
  assert.doesNotMatch(markdown, /\{\{|Beispiel Beispiel/);
  assert.equal(JSON.stringify(result).includes("Beispiel Beispiel"), false);
  const empty = reporting.renderPromptReport(
    collection.summarizePromptRun(run, []),
    config.messages,
    template,
    "empty",
  );
  assert.ok(empty.includes(config.messages.empty));
  assert.throws(() =>
    reporting.renderPromptReport(
      result,
      config.messages,
      "{{unknown}}",
      "test",
    ),
  );
  assert.throws(() =>
    reporting.renderPromptReport(result, config.messages, template, "../bad"),
  );
  assert.throws(() =>
    reporting.renderPromptReport(null, config.messages, template, "test"),
  );
});
