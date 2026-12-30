import { analyze } from "./analyze.js";
import { aiPhrases, transitionWords } from "../content/reference-data.js";

/** Locate normalized characters in the original UTF-16 source.
 * @param {string} source Input.
 * @param {Array} hits Ordered technical markers.
 * @returns {Array} Source positions, excluding removed markers. */
function offsets(source, hits) {
  const positions = [];
  let i = 0;
  let leading = true;
  for (const hit of [...hits, { index: source.length, char: "" }]) {
    while (i < hit.index) {
      if (!/\s/u.test(source[i])) leading = false;
      if (!leading) positions.push(i);
      i++;
    }
    if (!leading && (hit.cp === 160 || hit.cp === 8239)) positions.push(i);
    i += hit.char.length;
  }
  return positions;
}

/** Find recurring wording and local regularity without changing the score.
 * @param {string} source Original input.
 * @param {object} result Global analysis.
 * @returns {object} Original ranges and overlapping word windows. */
export function passages(source, result) {
  const text = result.analysisText;
  const pos = offsets(source, result.uni);
  const hits = [];
  const tokens = [];
  const groups = new Map();
  const recent = [];
  /** Save a span using original offsets.
   * @param {string} kind Category.
   * @param {number} first Start in working copy.
   * @param {number} end Exclusive end.
   * @param {string} note Explanation.
   * @returns {void} Adds a finding. */
  function add(kind, first, end, note) {
    hits.push({ kind, start: pos[first], end: pos[end - 1] + 1, note });
  }
  for (const item of result.rhetoric) {
    add("rhetoric", item.start, item.end, item.type + " · " + item.note);
    hits.at(-1).type = item.type;
  }
  for (const item of result.uni) {
    hits.push({
      kind: "technical",
      start: item.index,
      end: item.index + item.char.length,
      label: item.label,
      note:
        item.name +
        " · Position " +
        item.index +
        " im Original (UTF-16, ab 0).",
    });
  }
  for (const [kind, list, reason] of [
    [
      "phrase",
      aiPhrases,
      "Diese Wendung steht in der Liste allgemeiner Formulierungen.",
    ],
    [
      "transition",
      transitionWords,
      "Dieses Wort oder diese Wortgruppe verbindet Gedanken.",
    ],
  ]) {
    for (const phrase of list) {
      const pattern = new RegExp(
        "(?<![\\p{L}\\p{M}])" +
          phrase.replaceAll(" ", "\\s+") +
          "(?![\\p{L}\\p{M}])",
        "giu",
      );
      for (const match of text.matchAll(pattern)) {
        add(
          kind,
          match.index,
          match.index + match[0].length,
          "„" + phrase + "“ · " + reason,
        );
      }
    }
  }
  for (const sentence of text.matchAll(/[^.!?]+[.!?]+|[^.!?]+$/gu)) {
    const row = [];
    for (const word of sentence[0].matchAll(/\p{L}[\p{L}\p{M}'’-]*/gu)) {
      const start = sentence.index + word.index;
      const token = {
        start,
        end: start + word[0].length,
        value: word[0].toLocaleLowerCase("de-DE"),
      };
      row.push(token);
      tokens.push(token);
    }
    if (!row.length) continue;
    for (let i = -1; i + 3 <= row.length; i++) {
      const part = row.slice(Math.max(0, i), i + 3);
      let kind = "repeat";
      if (i < 0) kind = "opening";
      const values = [];
      for (const token of part) values.push(token.value);
      const key = kind + "|" + values.join(" ");
      if (!groups.has(key)) groups.set(key, []);
      groups
        .get(key)
        .push({ kind, start: part[0].start, end: part.at(-1).end });
    }
    recent.push(row.length);
    if (recent.length > 4) recent.shift();
    if (recent.length === 4 && Math.max(...recent) - Math.min(...recent) <= 2) {
      add(
        "length",
        row[0].start,
        row.at(-1).end,
        "Vier aufeinanderfolgende Sätze mit fast gleicher Länge (" +
          recent.join(", ") +
          " Wörter). Markiert ist der vierte Satz.",
      );
    }
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    for (const span of group) {
      let label = "Wortgruppe";
      if (span.kind === "opening") label = "Satzanfang";
      add(
        span.kind,
        span.start,
        span.end,
        label +
          " „" +
          text.slice(span.start, span.end) +
          "“ kommt " +
          group.length +
          " Mal vor.",
      );
    }
  }
  const windows = [];
  for (let i = 0; i < tokens.length; i += 75) {
    const stop = Math.min(tokens.length, i + 150);
    let start = 0;
    if (i > 0) start = tokens[i].start;
    let end = text.length;
    if (stop < tokens.length) end = tokens[stop].start;
    const window = {
      first: i + 1,
      last: stop,
      start: pos[start],
      end: pos[end - 1] + 1,
    };
    if (stop - i >= 80) {
      const local = analyze(text.slice(start, end).trim());
      window.score = local.score;
      window.reason = local.reasons.slice(0, 2).join(" ");
    }
    windows.push(window);
    if (stop === tokens.length) break;
  }
  return { hits, windows };
}
