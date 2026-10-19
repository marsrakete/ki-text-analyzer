/** Escape plain metadata for one Markdown table cell.
 * @param {*} value Plain cell value.
 * @returns {string} Escaped single-line cell. */
function cell(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/[\[\]()*_`!#]/g, "\\$&")
    .replace(/[\r\n]+/g, " ");
}

/** Render rows through the report's shared Markdown table structure.
 * @param {string[]} headings Centralized table headings.
 * @param {Array[]} rows Plain row data.
 * @param {string} empty Message for an empty table.
 * @returns {string} Markdown table or empty-state message. */
function table(headings, rows, empty) {
  if (!rows.length) return empty;
  const headingCells = [],
    separators = [],
    lines = [];
  for (const heading of headings) {
    headingCells.push(cell(heading));
    separators.push("---");
  }
  lines.push(
    "| " + headingCells.join(" | ") + " |",
    "| " + separators.join(" | ") + " |",
  );
  for (const row of rows) {
    const cells = [];
    for (const value of row) cells.push(cell(value));
    lines.push("| " + cells.join(" | ") + " |");
  }
  return lines.join("\n");
}

/** Render a text-free report with localized labels and a dedicated template.
 * @param {object} summary Collection summary from summarizePromptRun.
 * @param {object} content Centralized report messages and headings.
 * @param {string} template Markdown template with named placeholders.
 * @param {string} runName Validated collection name.
 * @returns {string} Readable report without response bodies or invented control scores. */
export function renderPromptReport(summary, content, template, runName) {
  if (
    !summary?.coverage ||
    !Array.isArray(summary.groups) ||
    typeof template !== "string" ||
    !/^[a-zA-Z0-9_-]{1,80}$/.test(runName || "")
  ) {
    throw new Error("Invalid prompt report inputs.");
  }
  const groups = [],
    issues = [],
    models = [],
    coverage = [];
  for (const [key, count] of Object.entries(summary.coverage)) {
    coverage.push([content.coverageLabels[key], count]);
  }
  for (const group of summary.groups) {
    groups.push([
      group.provider,
      content.status[group.status],
      group.genre,
      group.sourceFingerprint.slice(0, 12),
      group.count,
      group.mean.toLocaleString("de-DE", { maximumFractionDigits: 2 }),
      group.median.toLocaleString("de-DE"),
      group.min + "–" + group.max,
    ]);
  }
  for (const issue of summary.issues) {
    const flags = [];
    for (const flag of issue.flags) flags.push(content.flags[flag]);
    issues.push([
      issue.taskId,
      issue.provider,
      content.status[issue.status],
      flags.join("; "),
    ]);
  }
  for (const row of summary.observations) {
    let after = content.unknown;
    if (row.modelAfter?.visibleLabel) after = row.modelAfter.visibleLabel;
    models.push([
      row.taskId,
      row.provider,
      row.modelBefore?.visibleLabel || content.unknown,
      after,
    ]);
  }
  const replacements = {
    title: content.reportTitle,
    runName: cell(runName),
    generatedAt: summary.generatedAt,
    coverage: table(content.coverageHeaders, coverage, content.empty),
    groups: table(content.headers, groups, content.empty),
    issues: table(content.issueHeaders, issues, content.noIssues),
    models: table(content.modelHeaders, models, content.empty),
  };
  return template.replace(
    /\{\{(\w+)\}\}/g,
    /** Insert a known report section into the static template.
     * @param {string} match Complete placeholder.
     * @param {string} key Section name.
     * @returns {string} Rendered section; unknown placeholders throw. */
    (match, key) => {
      if (!(key in replacements))
        throw new Error("Unknown report placeholder: " + key);
      return replacements[key];
    },
  );
}
