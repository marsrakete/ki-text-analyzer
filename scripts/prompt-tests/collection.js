import { createHash } from "node:crypto";
import { words } from "../../src/shared/text.js";

/** Fingerprint response text to detect stale saved analyses.
 * @param {string} text Exact response text.
 * @returns {string} SHA-256 fingerprint. */
export function responseHash(text) {
  if (typeof text !== "string") {
    throw new TypeError("Expected response text.");
  }
  return createHash("sha256").update(text).digest("hex");
}

/** Validate frozen tasks and their collection identity.
 * @param {object} run Saved prompt manifest.
 * @returns {object} Validated manifest; invalid content throws. */
export function validatePromptRun(run) {
  if (
    run?.schemaVersion !== 1 ||
    run.kind !== "free_generation" ||
    !Array.isArray(run.tasks) ||
    run.tasks.length !== 10
  ) {
    throw new Error("Invalid free-generation manifest.");
  }
  const ids = new Set();
  for (const task of run.tasks) {
    if (
      !/^[a-z][a-z0-9-]{1,79}$/.test(task.id || "") ||
      ids.has(task.id) ||
      typeof task.title !== "string" ||
      !task.title.trim() ||
      typeof task.genre !== "string" ||
      !task.genre.trim() ||
      typeof task.prompt !== "string" ||
      !task.prompt.trim() ||
      !Number.isSafeInteger(task.minWords) ||
      !Number.isSafeInteger(task.maxWords) ||
      task.minWords < 1 ||
      task.maxWords < task.minWords
    ) {
      throw new Error("Invalid or duplicate writing task.");
    }
    ids.add(task.id);
  }
  return run;
}

/** Freeze the configured writing assignments without a human reference text.
 * @param {object} config Ten tasks, instruction and word limits.
 * @returns {object} New manifest with immutable prompt snapshots. */
export function createPromptRun(config) {
  if (
    config?.schemaVersion !== 1 ||
    typeof config.instruction !== "string" ||
    !config.instruction.trim() ||
    !Array.isArray(config.tasks)
  ) {
    throw new Error("Invalid prompt configuration.");
  }
  const instruction = config.instruction
    .replaceAll("{minWords}", String(config.minWords))
    .replaceAll("{maxWords}", String(config.maxWords));
  const tasks = [];
  for (const task of config.tasks) {
    if (typeof task.assignment !== "string" || !task.assignment.trim()) {
      throw new Error("Missing writing assignment.");
    }
    tasks.push({
      id: task.id,
      title: task.title,
      genre: task.genre,
      prompt: instruction + "\n\n" + task.assignment,
      minWords: config.minWords,
      maxWords: config.maxWords,
    });
  }
  return validatePromptRun({
    schemaVersion: 1,
    kind: "free_generation",
    createdAt: new Date().toISOString(),
    tasks,
  });
}

/** Create a record holding only a writing task and its generated responses.
 * @param {object} task Frozen task from the validated manifest.
 * @returns {object} Empty task record, with no fictitious original text. */
export function createPromptRecord(task) {
  return {
    schemaVersion: 1,
    kind: "free_generation",
    id: task.id,
    task: structuredClone(task),
    prompt: task.prompt,
    responses: [],
  };
}

/** Validate task provenance and response states when resuming a run.
 * @param {object} record Saved task record.
 * @param {object} task Expected frozen manifest task.
 * @returns {object} Validated record; mismatched provenance throws. */
export function validatePromptRecord(record, task) {
  if (
    record?.schemaVersion !== 1 ||
    record.kind !== "free_generation" ||
    record.id !== task.id ||
    record.prompt !== task.prompt ||
    JSON.stringify(record.task) !== JSON.stringify(task) ||
    !Array.isArray(record.responses)
  ) {
    throw new Error("Invalid prompt record or changed task snapshot.");
  }
  for (const answer of record.responses) {
    if (
      !["chatgpt", "gemini"].includes(answer.provider) ||
      !["accepted", "unreviewed", "failed", "skipped"].includes(answer.status)
    ) {
      throw new Error("Invalid response provider or status.");
    }
    if (
      ["accepted", "unreviewed"].includes(answer.status) &&
      (typeof answer.text !== "string" ||
        !answer.text.trim() ||
        !answer.model ||
        (!answer.generatedAt && !answer.importedAt))
    ) {
      throw new Error("Missing response text or provenance.");
    }
  }
  return record;
}

/** Flag obvious refusal phrases and deviations from the requested length.
 * @param {string} text Captured response, never changed by this check.
 * @param {object} task Required minimum and maximum word counts.
 * @returns {object} Word count and review flags; no assertion of factual correctness. */
export function assessResponse(text, task) {
  if (
    typeof text !== "string" ||
    !Number.isSafeInteger(task?.minWords) ||
    !Number.isSafeInteger(task?.maxWords) ||
    task.minWords < 1 ||
    task.maxWords < task.minWords
  ) {
    throw new TypeError("Invalid response or word limits.");
  }
  const wordCount = words(text).length;
  const flags = [];
  if (
    /\bich\s+kann\s+(?:dir\s+|ihnen\s+)?(?:dabei\s+)?(?:leider\s+)?(?:nicht|keinen?|diesen\s+text\s+nicht)|\bi\s+(?:cannot|can't)\s+(?:help|write|provide)|\b(?:tut\s+mir\s+leid|es\s+tut\s+mir\s+leid)[\s\S]{0,100}\b(?:nicht|ablehnen)/iu.test(
      text,
    )
  ) {
    flags.push("refusal");
  }
  if (wordCount < task.minWords) flags.push("too_short");
  if (wordCount > task.maxWords) flags.push("too_long");
  return { wordCount, flags };
}

/** Summarize latest responses without pretending there is a human control group.
 * @param {object} run Validated manifest.
 * @param {object[]} records Valid task records; missing records count as pending.
 * @returns {object} Coverage, quality issues and separate groups by provider, status, genre and code version. */
export function summarizePromptRun(run, records) {
  validatePromptRun(run);
  const byId = new Map();
  for (const record of records) {
    if (byId.has(record.id)) throw new Error("Duplicate task record.");
    byId.set(record.id, record);
  }
  const coverage = {
    tasks: run.tasks.length,
    expected: run.tasks.length * 2,
    captured: 0,
    accepted: 0,
    unreviewed: 0,
    pending: 0,
    failed: 0,
    skipped: 0,
    flagged: 0,
    missingAnalysis: 0,
    included: 0,
  };
  const groups = new Map();
  const issues = [],
    observations = [];
  for (const task of run.tasks) {
    const record = byId.get(task.id);
    if (!record) {
      coverage.pending += 2;
      continue;
    }
    validatePromptRecord(record, task);
    for (const provider of ["gemini", "chatgpt"]) {
      let selected;
      for (const answer of record.responses) {
        if (answer.provider === provider) selected = answer;
      }
      if (!selected) {
        coverage.pending++;
        continue;
      }
      if (!["accepted", "unreviewed"].includes(selected.status)) {
        coverage[selected.status]++;
        continue;
      }
      coverage.captured++;
      coverage[selected.status]++;
      const quality = assessResponse(selected.text, task);
      const analysis = selected.analysis;
      const flags = [...quality.flags];
      if (flags.length) coverage.flagged++;
      if (
        !analysis ||
        !Number.isFinite(analysis.score) ||
        analysis.score < 0 ||
        analysis.score > 100 ||
        analysis.responseHash !== responseHash(selected.text) ||
        !analysis.sourceFingerprint
      ) {
        flags.push("missing_analysis");
        coverage.missingAnalysis++;
      }
      observations.push({
        taskId: task.id,
        title: task.title,
        genre: task.genre,
        provider,
        status: selected.status,
        wordCount: quality.wordCount,
        flags,
        modelBefore: selected.model,
        modelAfter: selected.modelAfter || null,
        generatedAt: selected.generatedAt || null,
        importedAt: selected.importedAt || null,
      });
      if (flags.length) {
        issues.push({
          taskId: task.id,
          provider,
          status: selected.status,
          flags,
        });
        continue;
      }
      coverage.included++;
      const key = JSON.stringify([
        provider,
        selected.status,
        task.genre,
        analysis.sourceFingerprint,
      ]);
      if (!groups.has(key))
        groups.set(key, {
          provider,
          status: selected.status,
          genre: task.genre,
          sourceFingerprint: analysis.sourceFingerprint,
          scores: [],
        });
      groups.get(key).scores.push(analysis.score);
    }
  }
  const summaries = [];
  for (const group of groups.values()) {
    group.scores.sort(
      /** Order scores numerically for their median.
       * @param {number} left First score.
       * @param {number} right Second score.
       * @returns {number} Ascending order. */
      (left, right) => left - right,
    );
    let total = 0;
    for (const score of group.scores) total += score;
    const count = group.scores.length;
    summaries.push({
      provider: group.provider,
      status: group.status,
      genre: group.genre,
      sourceFingerprint: group.sourceFingerprint,
      count,
      mean: total / count,
      median:
        (group.scores[Math.floor((count - 1) / 2)] +
          group.scores[Math.floor(count / 2)]) /
        2,
      min: group.scores[0],
      max: group.scores.at(-1),
    });
  }
  return {
    schemaVersion: 1,
    kind: "free_generation",
    generatedAt: new Date().toISOString(),
    humanControlsPresent: false,
    detectionAccuracyMeasured: false,
    coverage,
    groups: summaries,
    issues,
    observations,
  };
}
