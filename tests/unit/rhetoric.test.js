import test from "node:test";
import assert from "node:assert/strict";
import { rhetoric } from "../../src/analysis/rhetoric.js";
import { analyze } from "../../src/analysis/analyze.js";
import { passages } from "../../src/analysis/passages.js";
import { comparisonRows } from "../../src/ui/comparison.js";

test("German sentence patterns and lists", () => {
  for (const [s, type] of [
    ["Es geht nicht um Geld, sondern um Zeit.", "Gegenüberstellung"],
    [
      "Einerseits ist es teuer, andererseits spart es Zeit.",
      "Gegenüberstellung",
    ],
    ["Das ist mehr als nur ein Test.", "Steigerung"],
    [
      "In einer zunehmend digital geprägten Welt leben viele Menschen.",
      "Einstiegsformel",
    ],
    ["Die gute Nachricht ist: Es klappt.", "Überleitung"],
    [
      "Dabei spielen drei Faktoren eine entscheidende Rolle.",
      "Dreier-Ankündigung",
    ],
    ["Wir brauchen Zeit, Geld und Geduld.", "Mögliche Dreiergruppe"],
    ["Schnell, leise und zuverlässig.", "Mögliche Dreiergruppe"],
    ["Zusammenfassend lässt sich sagen, es geht.", "Schlussformel"],
  ])
    assert.deepEqual(
      rhetoric(s).map((h) => h.type),
      [type],
      s,
    );
});
test("avoid cross-sentence and common false positives", () => {
  for (const s of [
    "Nicht heute. Morgen, sondern später.",
    "Er sagte, dass und warum er geht.",
    "Rot, Grün, Blau und Gelb.",
    "Ich lese drei Bücher.",
    "Nein. Nein.",
  ])
    assert.equal(rhetoric(s).length, 0, s);
});
test("repeat only final sentences of at least six words", () => {
  const s =
    "Heute war ein wirklich guter Tag. Morgen regnet es. HEUTE war ein wirklich guter Tag!";
  assert.equal(rhetoric(s)[0].type, "Wiederholter Schlusssatz");
  assert.equal(rhetoric(s + " Das war alles.").length, 0);
});
test("rhetorical offsets and counts refer to the correct sources", () => {
  const s = "🐦 Die gu%EF%B8%8Fte Nachricht ist: Es klappt!";
  const a = analyze(s);
  const b = analyze("Es klappt!");
  const span = passages(s, a).hits.find((h) => h.kind === "rhetoric");
  assert.equal(
    s.slice(span.start, span.end),
    "Die gu%EF%B8%8Fte Nachricht ist:",
  );
  assert.deepEqual(
    comparisonRows(a, b).find((r) => r[0] === "Rhetorische Muster"),
    ["Rhetorische Muster", "1", "0", "-1"],
  );
});
