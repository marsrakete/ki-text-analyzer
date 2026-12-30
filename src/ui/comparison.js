import { confidenceInfo } from "../analysis/scoring.js";
import { analyze } from "../analysis/analyze.js";
import { renderPassages } from "./passage-view.js";

/** Compare descriptive results using a consistent B minus A convention.
 * @param {object} a First analysis.
 * @param {object} b Second analysis.
 * @returns {Array} German display rows. */
export function comparisonRows(a, b) {
  const rows = [];
  /** Add a metric at the same precision in both columns.
   * @param {string} title Label.
   * @param {number} x First value.
   * @param {number} y Second value.
   * @param {number} digits Decimal places.
   * @param {boolean} share Show percentages.
   * @returns {void} Appends a row. */
  function row(title, x, y, digits = 0, share = false) {
    let suffix = "";
    if (share) {
      x *= 100;
      y *= 100;
      suffix = " %";
    }
    const format = new Intl.NumberFormat("de-DE", {
      maximumFractionDigits: digits,
    });
    const scale = 10 ** digits;
    const delta = (Math.round(y * scale) - Math.round(x * scale)) / scale;
    let sign = "";
    if (delta > 0) sign = "+";
    rows.push([
      title,
      format.format(x) + suffix,
      format.format(y) + suffix,
      sign + format.format(delta),
    ]);
  }
  row("Wörter", a.ws.length, b.ws.length);
  row("Sätze", a.ss.length, b.ss.length);
  row("Wörter je Satz", a.avgSentence, b.avgSentence, 1);
  row("Streuung der Satzlänge (Wörter)", a.sentenceSD, b.sentenceSD, 1);
  row("Zeichen je Wort", a.avgWord, b.avgWord, 1);
  row("Verschiedene Wörter / Wortzahl", a.lexical, b.lexical, 1, true);
  row("Anteil der Funktionswörter", a.functionWords, b.functionWords, 1, true);
  row(
    "Kommas je 100 Wörter",
    (100 * a.punctProfile.commas) / a.ws.length,
    (100 * b.punctProfile.commas) / b.ws.length,
    1,
  );
  row("Verschiedene Übergänge", a.transitions.length, b.transitions.length);
  row(
    "Verschiedene Standardformulierungen",
    a.phrases.length,
    b.phrases.length,
  );
  row("Rhetorische Muster", a.rhetoric.length, b.rhetoric.length);
  row(
    "Rhetorische Muster je 100 Wörter",
    (100 * a.rhetoric.length) / a.ws.length,
    (100 * b.rhetoric.length) / b.ws.length,
    1,
  );
  row("Technische Spuren", a.uni.length, b.uni.length);
  if (Math.min(a.ws.length, b.ws.length) >= 80)
    row("Sprachlicher Score (0–100)", a.score, b.score);
  return rows;
}

/** Wire the two-text mode independently of the single-text reference detector.
 * @param {Document} doc Page.
 * @returns {void} Installs controls. */
export function setupComparison(doc) {
  /** Locate a comparison control.
   * @param {string} id Element ID.
   * @returns {HTMLElement} Page element. */
  function get(id) {
    return doc.getElementById(id);
  }
  const first = get("input");
  const second = get("inputB");
  const message = get("pairMessage");
  const output = get("pairResults");
  /** Hide stale comparisons.
   * @returns {void} Clears previous details. */
  function reset() {
    output.hidden = true;
    message.textContent = "";
    for (const id of ["pairRows", "pairSummary", "readerA", "readerB"])
      get(id).replaceChildren();
  }
  /** Switch modes without discarding either input.
   * @param {boolean} both Comparison mode.
   * @returns {void} Updates buttons and fields. */
  function mode(both) {
    get("singleMode").setAttribute("aria-pressed", String(!both));
    get("pairMode").setAttribute("aria-pressed", String(both));
    get("sources").classList.toggle("paired", both);
    for (const id of ["labelA", "secondSource", "pairActions"])
      get(id).hidden = !both;
    for (const id of ["singleActions", "analysisMessage", "results"])
      get(id).hidden = both;
    if (both) first.setAttribute("aria-label", "Text A · Ausgangstext");
    else first.setAttribute("aria-label", "Text zur Analyse");
    reset();
    if (both && first.value) second.focus();
    else first.focus();
  }
  get("pairMode").onclick =
    /** Enable comparison.
     * @returns {void} Changes mode. */
    () => mode(true);
  get("singleMode").onclick =
    /** Return to single text.
     * @returns {void} Changes mode. */
    () => mode(false);
  first.addEventListener("input", reset);
  second.addEventListener("input", reset);
  get("clearPair").onclick =
    /** Clear both texts.
     * @returns {void} Invalidates results. */
    () => {
      second.value = "";
      first.value = "";
      first.dispatchEvent(
        new doc.defaultView.Event("input", { bubbles: true }),
      );
      first.focus();
    };
  get("swapBtn").onclick =
    /** Exchange sources.
     * @returns {void} Invalidates both modes. */
    () => {
      [first.value, second.value] = [second.value, first.value];
      first.dispatchEvent(
        new doc.defaultView.Event("input", { bubbles: true }),
      );
    };
  get("compareBtn").onclick =
    /** Render both local analyses.
     * @returns {void} Replaces comparison results. */
    () => {
      reset();
      const a = analyze(first.value);
      const b = analyze(second.value);
      if (!a.ws.length || !b.ws.length) {
        let field = first;
        let name = "A";
        if (a.ws.length) {
          field = second;
          name = "B";
        }
        message.textContent =
          "Bitte gib in Text " + name + " mindestens ein Wort ein.";
        field.focus();
        return;
      }
      const notes = [];
      if (first.value === second.value)
        notes.push("Beide Texte sind identisch.");
      else if (a.analysisText === b.analysisText)
        notes.push(
          "Nach der technischen Bereinigung sind die Texte identisch.",
        );
      else
        notes.push(
          "Die letzte Spalte zeigt, wie sich Text B von Text A unterscheidet.",
        );
      if (Math.min(a.ws.length, b.ws.length) < 80)
        notes.push("Der Scorevergleich erscheint ab 80 Wörtern je Text.");
      else if (Math.min(a.ws.length, b.ws.length) < 150)
        notes.push(
          "Unter 150 Wörtern wird der Score in Richtung 50 korrigiert.",
        );
      notes.push(
        "Aus stilistischen Ähnlichkeiten lässt sich keine gemeinsame Autorschaft ableiten.",
      );
      notes.push("Datengrundlage für A " + confidenceInfo(a).label + ", für B " + confidenceInfo(b).label + ". Die Einstufung beschreibt den Textumfang und die auswertbaren Merkmale.");
      get("pairSummary").textContent = notes.join(" ");
      for (const [label, ...values] of comparisonRows(a, b)) {
        const tr = get("pairRows").insertRow();
        const th = doc.createElement("th");
        th.scope = "row";
        th.textContent = label;
        tr.append(th);
        for (const value of values) tr.insertCell().textContent = value;
      }
      renderPassages(get("readerA"), first.value, a);
      renderPassages(get("readerB"), second.value, b);
      output.hidden = false;
      get("pairTitle").focus({ preventScroll: true });
      output.scrollIntoView({ block: "start" });
    };
}
