import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { analyze } from "../../src/analysis/analyze.js";
import { buildSubscores, confidenceInfo } from "../../src/analysis/scoring.js";

/** Write JSON atomically; the old document survives an interrupted write.
 * @param {string} path Destination file.
 * @param {object} value Serializable payload.
 * @returns {Promise<void>} Completes the write and rename. */
export async function saveJson(path, value) {
  const temporary = path + ".tmp";
  await writeFile(temporary, JSON.stringify(value, null, 2) + "\n", "utf8");
  await rename(temporary, path);
}

/** Read or create a resumable run manifest.
 * @param {string} directory Private local output directory.
 * @param {object} config Snapshot of feed, prompt and provider settings.
 * @returns {Promise<object>} Existing manifest or a new empty run. */
export async function openRun(directory, config) {
  await mkdir(join(directory, "articles"), { recursive: true });
  try {
    return JSON.parse(await readFile(join(directory, "run.json"), "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") {
      throw error;
    }
    const run = {
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      config,
      articles: [],
      events: [],
    };
    await saveJson(join(directory, "run.json"), run);
    return run;
  }
}

/** Validate paired text and model records before evaluating or resuming a run.
 * @param {object} record Locally stored article and rewrites.
 * @returns {object} Validated record; invalid provenance or text throws. */
export function validateRecord(record) {
  if (
    !record ||
    record.schemaVersion !== 1 ||
    !/^[a-f0-9]{64}$/.test(record.id || "") ||
    typeof record.original?.text !== "string" ||
    !record.original.text.trim() ||
    !Array.isArray(record.rewrites)
  ) {
    throw new Error("Ungültiger Testtext-Datensatz.");
  }
  for (const rewrite of record.rewrites) {
    if (
      !["chatgpt", "gemini"].includes(rewrite.provider) ||
      !["accepted", "unreviewed", "skipped", "failed"].includes(rewrite.status)
    ) {
      throw new Error("Ungültiger Anbieter oder Antwortstatus.");
    }
    if (
      ["accepted", "unreviewed"].includes(rewrite.status) &&
      (typeof rewrite.text !== "string" ||
        !rewrite.text.trim() ||
        (!rewrite.generatedAt && !rewrite.importedAt) ||
        !rewrite.model)
    ) {
      throw new Error("Antwort ohne Text oder Herkunftsangabe.");
    }
  }
  return record;
}

/** Produce the same statistical metrics and score used by the application.
 * @param {string} text Complete original or generated text.
 * @returns {object} Compact, JSON-safe analysis; no source text duplication. */
export function statisticalResult(text) {
  const result = analyze(text);
  return {
    score: result.score,
    wordCount: result.ws.length,
    sentenceCount: result.ss.length,
    subscores: buildSubscores(result),
    confidence: confidenceInfo(result),
    reasons: result.reasons,
    scoreParts: result.scoreParts,
    unicodeFindings: result.uni,
  };
}
