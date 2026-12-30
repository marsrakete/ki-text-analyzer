import test from "node:test";
import assert from "node:assert/strict";
import { cleanCopy, formatHints } from "../../src/analysis/forensics.js";
import { unicodeScan } from "../../src/analysis/unicode.js";

test("preserves emoji, directional text, markup and encoded spans by default", () => {
  const text = "e\u0301\u00a0👩‍💻❤️\u202eA\u202c\u200b%EF%B8%8F&amp;**Test**";
  const hits = unicodeScan(text);
  assert.equal(
    cleanCopy(text, hits, { basic: true, nfc: true }).copy,
    "é 👩‍💻❤️\u202eA\u202c\u200b%EF%B8%8F&amp;**Test**",
  );
  assert.equal(
    cleanCopy(text, hits, {
      basic: true,
      nfc: true,
      zero: true,
      direction: true,
      encoded: true,
    }).copy,
    "é 👩‍💻❤️A&amp;**Test**",
  );
  assert.equal(cleanCopy(text, hits, {}).copy, text);
});
test("flags mixed scripts, repeated selectors and encoded bidi controls", () => {
  const text = "Pаypal \ufe0f\ufe0f %E2%80%AE &#32; **Test**";
  const hints = formatHints(text, unicodeScan(text)).join(" ");
  for (const phrase of [
    "kyrillischen",
    "Variationsselektoren",
    "Richtungszeichen",
    "HTML",
    "Markdown",
  ])
    assert.ok(hints.includes(phrase));
});
