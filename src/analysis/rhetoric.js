/** German surface patterns. A match describes wording only. */
const rules = [
  [
    "Gegenüberstellung",
    /(?<![\p{L}\p{M}])(?:es\s+geht\s+)?nicht\s+(?:nur\s+)?[^.!?;\n,]{1,100},\s*sondern\s+(?:auch\s+)?\p{L}[\p{L}\p{M}-]*/giu,
    "Der Satz stellt zwei Aussagen mit „nicht …, sondern …“ gegenüber oder ergänzt die erste Aussage.",
  ],
  [
    "Gegenüberstellung",
    /(?<!\p{L})einerseits\s+[^.!?;\n]{1,100}?[, ]\s*andererseits(?!\p{L})/giu,
    "„Einerseits … andererseits“ ordnet zwei Perspektiven einander zu.",
  ],
  [
    "Steigerung",
    /(?<!\p{L})(?:ist|sind|war|waren|bleibt)\s+mehr\s+als\s+nur\s+\p{L}[\p{L}\p{M}-]*/giu,
    "„Mehr als nur“ hebt die Bedeutung einer Sache hervor.",
  ],
  [
    "Einstiegsformel",
    /(?<!\p{L})in\s+einer\s+(?:zunehmend|immer\s+mehr)\s+[^.!?;,\n]{1,80}?\s+(?:welt|zeit|gesellschaft|landschaft|ära)(?!\p{L})/giu,
    "Die Formulierung stellt das Thema in einen allgemeinen zeitlichen oder gesellschaftlichen Rahmen.",
  ],
  [
    "Überleitung",
    /(?<!\p{L})die\s+(?:gute|schlechte)\s+nachricht\s*(?:ist(?!\p{L})\s*:?|:)/giu,
    "Die Wendung kündigt eine positive oder negative Bewertung an.",
  ],
  [
    "Dreier-Ankündigung",
    /(?<!\p{L})(?:drei|3)\s+(?:(?:zentrale|wichtige|entscheidende|wesentliche|konkrete)\s+)?(?:faktoren|punkte|gründe|schritte|aspekte|säulen|fragen|vorteile|elemente)(?!\p{L})/giu,
    "Der Text kündigt drei Elemente an. Ob die Aufzählung folgt, bleibt offen.",
  ],
  [
    "Schlussformel",
    /(?<!\p{L})(?:(?:zusammenfassend|abschließend|insgesamt)\s+(?:lässt\s+sich\s+(?:sagen|festhalten|feststellen|konstatieren)|(?:kann\s+man|können\s+wir)\s+(?:sagen|festhalten))|alles\s+in\s+allem|am\s+ende\s+des\s+tages|als\s+fazit\s+(?:bleibt|lässt\s+sich\s+festhalten))(?!\p{L})/giu,
    "Diese Wendung leitet eine Zusammenfassung oder ein Fazit ein.",
  ],
];

/** Locate German rhetorical signals in the statistical working copy.
 * @param {string} text Normalized source.
 * @returns {Array} Ordered UTF-16 ranges, category and explanation. */
export function rhetoric(text) {
  const found = [];
  for (const [type, pattern, note] of rules) {
    for (const match of text.matchAll(pattern)) {
      found.push({
        type,
        start: match.index,
        end: match.index + match[0].trimEnd().length,
        note,
      });
    }
  }
  // Restrict list detection to parallel nouns or consistently lower-case words.
  const list =
    /(?<![\p{L}\p{M}-])(\p{L}[\p{L}\p{M}-]+),[ \t]+(\p{L}[\p{L}\p{M}-]+)[ \t]+(?:und|oder)[ \t]+(\p{L}[\p{L}\p{M}-]+)(?![\p{L}\p{M}-])/gu;
  for (const match of text.matchAll(list)) {
    const [, a, b, c] = match;
    if (/^\p{Lu}/u.test(b) !== /^\p{Lu}/u.test(c)) continue;
    if (/^\p{Lu}/u.test(b) && !/^\p{Lu}/u.test(a)) continue;
    if (
      /^(?:aber|dass|weil|wenn|wie|um|ob|so|die|der|das|den|ein|eine|ich|wir|sie|er|es|du|ihr|und|oder|ist|sind)$/iu.test(
        b,
      )
    )
      continue;
    if (new Set([a.toLowerCase(), b.toLowerCase(), c.toLowerCase()]).size < 3)
      continue;
    const prefix = text.slice(Math.max(0, match.index - 64), match.index);
    if (
      /,[ \t]*$/u.test(prefix) ||
      /^(?:und|oder)\s/iu.test(
        text.slice(match.index + match[0].length).trimStart(),
      )
    )
      continue;
    found.push({
      type: "Mögliche Dreiergruppe",
      start: match.index,
      end: match.index + match[0].length,
      note: "Drei einzelne Wörter sind durch Komma und „und“ oder „oder“ verbunden. Das kann auch eine gewöhnliche Liste sein.",
    });
  }
  const sentences = new Set();
  let last;
  for (const match of text.matchAll(/[^.!?]+/gu)) {
    const value = match[0].trim();
    if (!value) continue;
    if (last) sentences.add(last.key);
    const key = value.toLocaleLowerCase("de-DE").replace(/\s+/gu, " ");
    const start = match.index + match[0].indexOf(value);
    last = { key, start, end: start + value.length };
  }
  if (
    last &&
    sentences.has(last.key) &&
    (last.key.match(/\p{L}+/gu) || []).length >= 6
  ) {
    found.push({
      type: "Wiederholter Schlusssatz",
      start: last.start,
      end: last.end,
      note: "Dieser letzte Satz kommt bereits früher im Text vor. Großschreibung, Leerraum und Satzendzeichen werden beim Vergleich ignoriert.",
    });
  }
  return found.sort(
    /** Sort by position.
     * @param {object} a First match.
     * @param {object} b Second match.
     * @returns {number} Source order. */
    (a, b) => a.start - b.start,
  );
}
