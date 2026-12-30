import { suspiciousUnicode, unicodeLabels } from "../content/reference-data.js";

const extra = new Map([
  [0x061c, "ALM · Arabische Richtungsmarke"],
  [0x202a, "LRE · Einbettung links nach rechts"],
  [0x202b, "RLE · Einbettung rechts nach links"],
  [0x202c, "PDF · Ende der Richtungsvorgabe"],
  [0x202d, "LRO · Leserichtung links nach rechts erzwingen"],
  [0x202e, "RLO · Leserichtung rechts nach links erzwingen"],
  [0x2066, "LRI · Links-nach-rechts-Isolat"],
  [0x2067, "RLI · Rechts-nach-links-Isolat"],
  [0x2068, "FSI · Isolat mit automatischer Richtung"],
  [0x2069, "PDI · Ende des Isolats"],
  [0x034f, "CGJ · Combining Grapheme Joiner"],
  [0x200e, "LRM · Left-to-Right Mark"],
  [0x200f, "RLM · Right-to-Left Mark"],
  [0x202f, "NNBSP · Schmales geschütztes Leerzeichen"],
  [0x00a0, "NBSP · Geschütztes Leerzeichen"],
]);

/** Scan raw code points and individual percent-encoded UTF-8 characters.
 * @param {string} text Original text.
 * @returns {Array} Markers with UTF-16 offsets and original source spans. */
export function unicodeScan(text) {
  const found = [];
  const tokens = /%f[0-4](?:%[89ab][\da-f]){3}|%e[\da-f](?:%[89ab][\da-f]){2}|%c2%a0|%cd%8f|%d8%9c|[\s\S]/giu;
  let previous = "";
  for (const match of text.matchAll(tokens)) {
    const char = match[0];
    const encoded = char.length > 2;
    let value = char;
    if (encoded) {
      try {
        value = decodeURIComponent(char);
      } catch {
        previous = "";
        continue;
      }
    }
    const cp = value.codePointAt(0);
    let name = suspiciousUnicode.get(cp) || extra.get(cp);
    let label = unicodeLabels.get(cp) || name?.split(" ")[0];
    let contextual = false;
    if ((cp >= 0xfe00 && cp <= 0xfe0f) || (cp >= 0xe0100 && cp <= 0xe01ef)) {
      let number = cp - 0xfe00 + 1;
      if (cp >= 0xe0100) number = cp - 0xe0100 + 17;
      label = "VS" + number;
      name = "Variation Selector-" + number;
      if (number === 15 || number === 16) {
        contextual = /\p{Emoji}/u.test(previous);
        if (contextual && number === 16) name += " · Emoji-Darstellung";
        if (contextual && number === 15) name += " · Textdarstellung";
        if (!contextual) name += " · ohne erkennbaren Emoji-Bezug";
      }
    } else if (cp >= 0xe0000 && cp <= 0xe007f) {
      label = "TAG";
      name = "Unicode-Tags-Block";
    } else if (cp === 0x200d && /[\p{Extended_Pictographic}\ufe0f]/u.test(previous)) {
      const next = text.slice(match.index + char.length);
      contextual = /^\p{Extended_Pictographic}/u.test(next);
      if (contextual) name += " · Emoji-Verbindung";
    }
    if (name) {
      if (encoded) {
        label = "URL:" + label;
        name += " · URL-kodiert " + char;
      }
      found.push({
        index: match.index, cp, name, char, label, encoded, contextual,
      });
    }
    if (cp === 0xfe0f && contextual) {
      previous = "\ufe0f";
    } else if (!/\p{Emoji_Modifier}/u.test(value)) {
      previous = value;
    }
  }
  return found;
}

/** Normalize only recognized spans without decoding arbitrary URL content.
 * @param {string} source Original text.
 * @param {Array} findings Ordered source spans.
 * @returns {string} Statistical working copy. */
export function normalizeMarkers(source, findings) {
  let result = "";
  let start = 0;
  for (const item of findings) {
    result += source.slice(start, item.index);
    if (item.cp === 0xa0 || item.cp === 0x202f) result += " ";
    start = item.index + item.char.length;
  }
  return (result + source.slice(start)).trim();
}
/** Count Latin, Cyrillic and Greek characters.
 * @param {string} text Source text.
 * @returns {object} Result of this operation. */
export function scriptMix(text) {
  const latin = (text.match(/\p{Script=Latin}/gu) || []).length;
  const cyr = (text.match(/\p{Script=Cyrillic}/gu) || []).length;
  const greek = (text.match(/\p{Script=Greek}/gu) || []).length;
  return {
    latin,
    cyr,
    greek,
  };
}
