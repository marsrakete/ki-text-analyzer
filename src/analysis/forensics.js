/** Describe formatting without treating it as evidence of authorship.
 * @param {string} text Original text.
 * @param {Array} hits Unicode scan.
 * @returns {Array} Plain-language findings. */
export function formatHints(text, hits) {
  const hints = [];
  if (text !== text.normalize("NFC"))
    hints.push(
      "Die Zeichenfolge weicht von NFC ab. Buchstaben und Akzente können getrennt kodiert sein.",
    );
  const patterns = [
    [
      "Mögliche HTML-Entities",
      /&(?:#[0-9]{1,7}|#x[\da-f]{1,6}|[a-z][a-z0-9]{1,30});/giu,
    ],
    [
      "Mögliche Markdown-Formatierung",
      /^(?:#{1,6}[ \t]+|>[ \t]+|[-*+]\s+)|\*\*[^*\n]+\*\*|\[[^\[\]\n]+\]\([^)\n]+\)/gmu,
    ],
    [
      "Wörter mit lateinischen und ähnlich aussehenden griechischen oder kyrillischen Zeichen",
      /[\p{L}\p{M}]+/gu, true,
    ],
  ];
  for (const [label, pattern, checkScripts] of patterns) {
    const samples = new Set();
    let count = 0;
    for (const match of text.matchAll(pattern)) {
      if (
        checkScripts &&
        (!/\p{Script=Latin}/u.test(match[0]) ||
          !/[аАВеЕкКМНоОрРсСТуХхіІјΑΒΕΖΗΙΚΜΝΟΡΤΥΧο]/u.test(match[0]))
      )
        continue;
      count++;
      if (samples.size < 3) samples.add(match[0].slice(0, 45));
    }
    if (count)
      hints.push(label + " (" + count + ") · " + [...samples].join(" · "));
  }
  let quotes = 0;
  for (const re of [/"/u, /[„“”]/u, /[«»]/u]) if (re.test(text)) quotes++;
  if (quotes > 1)
    hints.push(
      "Mehrere Formen doppelter Anführungszeichen kommen gemeinsam vor.",
    );
  const spaces = new Set(text.match(/\p{Zs}/gu) || []);
  if (spaces.size > 1) {
    const codes = [];
    for (const ch of spaces)
      codes.push(
        "U+" + ch.codePointAt(0).toString(16).toUpperCase().padStart(4, "0"),
      );
    hints.push("Verschiedene Leerzeichen · " + codes.join(", "));
  }
  let end = -1;
  let run = 0;
  let longest = 0;
  let bidi = 0;
  for (const item of hits) {
    if (/\p{Bidi_Control}/u.test(String.fromCodePoint(item.cp))) bidi++;
    if (item.index !== end) run = 0;
    if (/\p{Variation_Selector}/u.test(String.fromCodePoint(item.cp))) run++;
    else run = 0;
    longest = Math.max(longest, run);
    end = item.index + item.char.length;
  }
  if (bidi)
    hints.push(
      "Richtungszeichen (" +
        bidi +
        ") können die angezeigte Reihenfolge ändern. Details stehen in der Unicode-Tabelle.",
    );
  if (longest > 1)
    hints.push(
      "Längste zusammenhängende Folge von Variationsselektoren · " +
        longest +
        " Zeichen. Die Ursache ist offen.",
    );
  if (!hints.length)
    hints.push("Keine weiteren Formatierungshinweise gefunden.");
  return hints;
}

/** Make a conservative copy from original source spans.
 * @param {string} text Original.
 * @param {Array} hits Ordered markers.
 * @param {object} options Explicit choices.
 * @returns {object} Preview and modification counts. */
export function cleanCopy(text, hits, options) {
  let copy = "";
  let start = 0;
  const changes = new Map();
  for (const item of hits) {
    if (item.encoded && !options.encoded) continue;
    const cp = item.cp;
    let replacement = "";
    if (options.basic && (cp === 160 || cp === 8239)) replacement = " ";
    else if (!(
      (options.basic && (cp === 173 || cp === 65279)) ||
      (options.zero && (cp === 8203 || cp === 8288)) ||
      (options.direction &&
        /\p{Bidi_Control}/u.test(String.fromCodePoint(cp))) ||
      (options.encoded &&
        item.encoded &&
        !item.contextual &&
        (cp === 0xfe0f || cp === 0xfe0e))
    ))
      continue;
    copy += text.slice(start, item.index) + replacement;
    start = item.index + item.char.length;
    changes.set(item.label, (changes.get(item.label) || 0) + 1);
  }
  copy += text.slice(start);
  if (options.nfc && copy !== copy.normalize("NFC")) {
    copy = copy.normalize("NFC");
    changes.set("NFC", 1);
  }
  return { copy, changes };
}
