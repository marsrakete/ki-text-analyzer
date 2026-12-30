import { readFile, readdir, stat } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { analyze } from "../src/analysis/analyze.js";

/** Read UTF-8 JSON, including PowerShell BOMs.
 * @param {string} path Input file.
 * @returns {Promise<object>} Parsed value. */
async function read(path) {
  return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/u, ""));
}

/** Score independent pairs or class samples at inclusive thresholds.
 * @param {number[]} a Reference scores.
 * @param {number[]} b Generated scores.
 * @returns {object} ROC points and tie-adjusted rank statistic. */
export function roc(a, b) {
  if (!a.length || !b.length) throw Error("Beide Gruppen benötigen Daten.");
  const bins = new Map();
  for (const [index, values] of [a, b].entries()) {
    for (const n of values) {
      if (!Number.isFinite(n)) throw Error("Ungültiger Messwert.");
      if (!bins.has(n)) bins.set(n, [0, 0]);
      bins.get(n)[index]++;
    }
  }
  const points = [{ threshold: null, referenceRate: 0, generatedRate: 0 }];
  let x = 0,
    y = 0,
    area = 0;
  for (const threshold of [...bins.keys()].sort(
    /** Order cutoffs from high to low.
     * @param {number} left First cutoff.
     * @param {number} right Second cutoff.
     * @returns {number} Order. */
    (left, right) => right - left,
  )) {
    const [dx, dy] = bins.get(threshold);
    area += dx * (y + dy / 2);
    x += dx;
    y += dy;
    points.push({
      threshold,
      referenceRate: x / a.length,
      generatedRate: y / b.length,
    });
  }
  return { auc: area / (a.length * b.length), points };
}

/** Aggregate without exporting input text.
 * @param {Array} rows Records with group and numeric features.
 * @param {string} reference Reference group.
 * @param {string} group Generated group.
 * @param {boolean} paired Match by article ID.
 * @returns {object} Comparison. */
export function compare(rows, reference, group, paired) {
  const refs = new Map();
  const generated = new Map();
  for (const r of rows) {
    if (r.group !== reference && r.group !== group) continue;
    let target = refs;
    if (r.group === group) target = generated;
    if (target.has(r.id))
      throw Error("Mehrfacher Gruppenbeitrag zur selben ID.");
    target.set(r.id, r.values);
  }
  if (paired) {
    for (const id of generated.keys())
      if (!refs.has(id)) throw Error("Fehlendes Original.");
    for (const id of refs.keys()) if (!generated.has(id)) refs.delete(id);
  }
  if (!refs.size || !generated.size) throw Error("Fehlende Vergleichsgruppe.");
  const metrics = {};
  for (const name of Object.keys(refs.values().next().value)) {
    const a = [],
      b = [];
    let higher = 0,
      equal = 0;
    for (const values of refs.values()) a.push(values[name]);
    for (const [id, values] of generated) {
      b.push(values[name]);
      if (paired && values[name] > refs.get(id)[name]) higher++;
      if (paired && values[name] === refs.get(id)[name]) equal++;
    }
    const metric = roc(a, b);
    if (paired)
      metric.pairs = { higher, equal, lower: b.length - higher - equal };
    if (name === "score") {
      metric.cutoffs = [];
      for (let threshold = 0; threshold <= 100; threshold++) {
        let referenceCount = 0,
          generatedCount = 0;
        for (const n of a) if (n >= threshold) referenceCount++;
        for (const n of b) if (n >= threshold) generatedCount++;
        metric.cutoffs.push({ threshold, referenceCount, generatedCount });
      }
    }
    metrics[name] = metric;
  }
  return {
    reference,
    group,
    paired,
    referenceN: refs.size,
    generatedN: generated.size,
    metrics,
  };
}

/** Load only the frozen, reviewed development comparison.
 * @param {object} archive Historical report.
 * @returns {Array} Score-only rows. */
export function historical(archive) {
  const rows = [];
  const seen = new Set();
  for (const r of archive.rows) {
    if (r.run !== "auto-03" || r.excluded) continue;
    let group = "publisher_unverified";
    if (r.category === "rewrite" && r.status === "accepted") group = r.provider;
    else if (r.category !== "original" || r.status !== "publisher_unverified")
      continue;
    if (seen.has(r.textHash)) throw Error("Doppelter Text im Archiv.");
    seen.add(r.textHash);
    rows.push({ id: r.articleId, group, values: { score: r.after } });
  }
  return rows;
}

/** Calculate descriptive indicators from private records.
 * @param {string} text Original text.
 * @returns {object} Numeric measurements. */
export function features(text) {
  const r = analyze(text);
  if (!r.ws.length) throw Error("Text ohne Wörter.");
  const scale = 100 / r.ws.length;
  return {
    score: r.score,
    words: r.ws.length,
    meanSentence: r.avgSentence,
    sentenceCV: r.sentCV,
    vocabulary: r.lexical,
    functionWords: r.functionWords,
    phraseTypesPer100: r.phrases.length * scale,
    transitionTypesPer100: r.transitions.length * scale,
    rhetoricPer100: r.rhetoric.length * scale,
    trigramRepeat: r.triProfile.repeatRate,
  };
}

/** Read one collector directory or a documented private corpus array.
 * @param {string} path Directory of articles/tasks or JSON array.
 * @param {Set} seen Cross-file duplicate guard.
 * @returns {Promise<Array>} Labeled measurements. */
async function local(path, seen) {
  let records = [];
  if ((await stat(path)).isDirectory()) {
    for (const file of await readdir(path))
      if (file.endsWith(".json")) records.push(await read(join(path, file)));
  } else records = await read(path);
  const rows = [];
  /** Reject duplicates instead of counting a repeated response twice.
   * @param {string} id Topic or document ID.
   * @param {string} group Label.
   * @param {string} text Raw input.
   * @returns {void} Stores numeric features. */
  function add(id, group, text) {
    if (!id || typeof text !== "string" || !text.trim())
      throw Error("Text oder ID fehlt.");
    const key = text.normalize("NFC").trim().replace(/\s+/gu, " ");
    if (seen.has(key)) throw Error("Doppelter Text. Bitte die Auswahl prüfen.");
    seen.add(key);
    rows.push({ id, group, values: features(text) });
  }
  for (const r of records) {
    if (r.original?.text) add(r.id, "publisher_unverified", r.original.text);
    else if (
      r.kind === "human" &&
      r.source?.trim() &&
      Number.isInteger(r.year) &&
      r.year > 0 &&
      r.year < 2022 &&
      r.verified === true &&
      r.language === "de"
    ) {
      add(r.id, "human_de_pre2022", r.text);
      continue;
    } else if (r.kind !== "free_generation")
      throw Error("Unbekannter Datensatz oder unbestätigte Kontrollquelle.");
    for (const answer of r.rewrites ?? r.responses) {
      if (answer.status !== "accepted" || answer.excluded) continue;
      if (answer.text?.trim().split(/\s+/u).length < 20) continue;
      if (
        !answer.provider ||
        !answer.model ||
        (!answer.generatedAt && !answer.importedAt)
      )
        throw Error("Anbieter oder Modellangabe fehlt.");
      let kind = "prompt";
      if (r.original) kind = "rewrite";
      add(
        r.id,
        JSON.stringify([kind, answer.provider, modelIdentity(answer.model)]),
        answer.text,
      );
    }
  }
  return rows;
}

/** Separate source classes and avoid pooling model versions.
 * @param {string[]} paths Inputs, empty for archived scores.
 * @returns {Promise<object>} Text-free report. */
export async function evaluate(paths) {
  const rows = [];
  let mode = "historical-auto-03";
  if (!paths.length)
    rows.push(
      ...historical(
        await read("reports/scoring-interpunct-20261019/comparison.json"),
      ),
    );
  else {
    mode = "local";
    const seen = new Set();
    for (const path of paths) rows.push(...(await local(path, seen)));
  }
  const groups = new Set();
  for (const row of rows) groups.add(row.group);
  const comparisons = [];
  for (const group of groups) {
    if (["publisher_unverified", "human_de_pre2022"].includes(group)) continue;
    let reference = "publisher_unverified";
    if (paths.length && JSON.parse(group)[0] === "prompt")
      reference = "human_de_pre2022";
    comparisons.push(
      compare(rows, reference, group, reference === "publisher_unverified"),
    );
  }
  if (!comparisons.length) throw Error("Keine geprüften KI-Antworten.");
  return {
    mode,
    notice:
      "Deskriptiver Vergleich. Publizierte Originale sind nicht als menschlich verifiziert. Keine automatische Änderung der Gewichte oder Grenzwerte.",
    comparisons,
  };
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  console.log(JSON.stringify(await evaluate(process.argv.slice(2)), null, 2));
}

/** Keep stable model metadata and discard observation timestamps.
 * @param {string|object} model Collector metadata.
 * @returns {string|object} Stable grouping identity. */
export function modelIdentity(model) {
  if (typeof model === "string") return model;
  return {
    visibleLabel: model.visibleLabel || null,
    exactVersion: model.exactVersion || null,
    versionVerified: model.versionVerified === true,
  };
}
