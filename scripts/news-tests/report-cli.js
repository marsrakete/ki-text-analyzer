import { parseArgs } from "node:util";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildNewsReport } from "./report.js";
import { saveJson } from "./store.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { values } = parseArgs({
  options: {
    run: { type: "string" },
    review: { type: "string", default: "all" },
    top: { type: "string", default: "5" },
  },
});
if (!values.run || !/^[a-zA-Z0-9_-]{1,80}$/.test(values.run)) {
  throw new Error("Ungültiger RunName.");
}
const directory = resolve(root, ".tools/news-tests/runs", values.run);
const run = JSON.parse(await readFile(join(directory, "run.json"), "utf8"));
const content = JSON.parse(
  await readFile(join(root, "config/news-report.config.json"), "utf8"),
);
const template = await readFile(join(root, "templates/news-report.md"), "utf8");
const records = [];
for (const entry of run.articles) {
  if (!/^[a-f0-9]{64}$/.test(entry.id || "")) {
    throw new Error("Ungültige Artikel-ID im Manifest.");
  }
  try {
    const record = JSON.parse(
      await readFile(join(directory, "articles", entry.id + ".json"), "utf8"),
    );
    if (record.id !== entry.id) {
      throw new Error("Artikel-ID passt nicht zur Datei.");
    }
    records.push(record);
  } catch (error) {
    records.push({ id: entry.id, loadError: error.message });
  }
}
const report = buildNewsReport(run, records, {
  reviewStatus: values.review,
  top: Number(values.top),
});
report.runName = values.run;

/** Format a nullable measurement using German numeric conventions.
 * @param {number|null} value Measurement or absent result.
 * @returns {string} Human-readable number with up to two decimal places. */
function number(value) {
  if (value === null || value === undefined) {
    return "–";
  }
  return value.toLocaleString("de-DE", { maximumFractionDigits: 2 });
}

/** Render a nullable measurement range.
 * @param {object|null} range Inclusive minimum and maximum.
 * @returns {string} German range text or no-overlap label. */
function range(range) {
  if (!range) {
    return content.noOverlap;
  }
  return number(range.min) + "–" + number(range.max);
}

/** Render a stable short code fingerprint.
 * @param {object} group Report group or pair.
 * @returns {string} Short code version or explicit unknown label. */
function version(group) {
  return (group.sourceFingerprint || content.unknown).slice(0, 12);
}

/** Escape untrusted metadata for a Markdown table cell.
 * @param {*} value Plain cell data.
 * @returns {string} Single-line escaped Markdown text. */
function cell(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/[\[\]()*_`!#]/g, "\\$&")
    .replace(/[\r\n]+/g, " ")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/** Format a table from centralized headings and plain data without HTML rendering.
 * @param {string[]} headings Localized heading labels.
 * @param {Array[]} rows Cell data.
 * @returns {string} Markdown table or a meaningful empty-state message. */
function table(headings, rows) {
  if (!rows.length) {
    return content.empty;
  }
  const lines = [
    "| " + headings.map(cell).join(" | ") + " |",
    "| " +
      headings
        .map(
          /** Supply a Markdown column separator.
           * @returns {string} Separator token. */
          () => "---",
        )
        .join(" | ") +
      " |",
  ];
  for (const row of rows) {
    lines.push("| " + row.map(cell).join(" | ") + " |");
  }
  return lines.join("\n");
}

/** Convert selected pair examples into plain table data.
 * @param {object[]} pairs Ranked comparisons.
 * @returns {Array[]} Localized metadata and measurements, without article text. */
function examples(pairs) {
  const rows = [];
  for (const pair of pairs) {
    rows.push([
      pair.source,
      pair.provider,
      content.status[pair.reviewStatus],
      pair.title,
      number(pair.originalScore),
      number(pair.rewriteScore),
      number(pair.difference),
    ]);
  }
  return rows;
}

const groupRows = [],
  ranges = [],
  lengths = [],
  models = [],
  coverage = [],
  issues = [];
for (const [key, count] of Object.entries(report.coverage)) {
  coverage.push([content.coverageLabels[key], count]);
}
for (const group of report.groups) {
  const identity = [
    group.provider,
    content.status[group.reviewStatus],
    version(group),
  ];
  groupRows.push([
    ...identity,
    group.count,
    number(group.original.mean),
    number(group.rewrite.mean),
    number(group.difference.mean),
    number(group.higherPercent),
  ]);
  ranges.push([
    ...identity,
    range(group.original),
    range(group.rewrite),
    range(group.overlap),
    group.higher + " / " + group.equal + " / " + group.lower,
    number(group.difference.median),
  ]);
  lengths.push([
    ...identity,
    number(group.originalWords.mean),
    number(group.rewriteWords.mean),
    number(group.wordRatio.mean),
    number(group.lengthDifferenceCorrelation),
  ]);
  models.push([...identity, group.modelLabels.join("; ")]);
}
const issueCounts = new Map();
for (const issue of report.issues) {
  issueCounts.set(issue.code, (issueCounts.get(issue.code) || 0) + 1);
}
for (const [code, count] of issueCounts) {
  issues.push([content.issueLabels[code], count]);
}
let issueText = content.noIssues;
if (issues.length) {
  issueText = table(content.issueColumns, issues);
}
const replacements = {
  title: content.title,
  runName: values.run,
  generatedAt: report.generatedAt,
  filter: report.reviewFilter,
  sourceNotice: content.sourceNotice,
  coverage: table(content.coverageColumns, coverage),
  groups: table(content.consoleColumns, groupRows),
  ranges: table(content.rangeColumns, ranges),
  lengths: table(content.lengthColumns, lengths),
  largest: table(content.exampleColumns, examples(report.largestDifferences)),
  smallest: table(content.exampleColumns, examples(report.smallestDifferences)),
  models: table(content.modelColumns, models),
  issues: issueText,
};
const markdown = template.replace(
  /\{\{(\w+)\}\}/g,
  /** Insert one known report-template placeholder.
   * @param {string} match Complete placeholder.
   * @param {string} key Placeholder key.
   * @returns {string} Resolved report section. */
  (match, key) => {
    if (!(key in replacements)) {
      throw new Error("Unbekannter Berichtsplatzhalter: " + key);
    }
    return replacements[key];
  },
);
const output = join(directory, "reports");
await mkdir(output, { recursive: true });
const jsonPath = join(output, "auswertung-" + report.reviewFilter + ".json");
const markdownPath = join(output, "auswertung-" + report.reviewFilter + ".md");
await saveJson(jsonPath, report);
await writeFile(markdownPath, markdown, "utf8");
console.log(content.title + ": " + values.run);
/** Print a named-column console table instead of numeric array headings.
 * @param {string[]} headings Centralized column names.
 * @param {Array[]} rows Plain data rows.
 * @returns {void} Writes a readable console overview. */
function printTable(headings, rows) {
  const objects = [];
  for (const row of rows) {
    const object = {};
    for (let index = 0; index < row.length; index++) {
      object[headings[index]] = row[index];
    }
    objects.push(object);
  }
  console.table(objects);
}
printTable(content.coverageColumns, coverage);
if (groupRows.length) {
  printTable(content.consoleColumns, groupRows);
} else {
  console.log(content.empty);
}
console.log(content.reportSaved + "\n" + markdownPath + "\n" + jsonPath);
