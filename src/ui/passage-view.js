import { passages } from "../analysis/passages.js";

const labels = {
  technical: "Technische Spuren",
  phrase: "Formulierungen",
  transition: "Übergänge",
  opening: "Satzanfänge",
  repeat: "Wortgruppen",
  length: "Satzlängen",
};

/** Render selectable local scores and layered source annotations.
 * @param {HTMLElement} host Container.
 * @param {string} source Unmodified text.
 * @param {object} result Global metrics.
 * @returns {void} Replaces the previous reading view. */
export function renderPassages(host, source, result) {
  const { hits, windows } = passages(source, result);
  const doc = host.ownerDocument;
  const enabled = new Set();
  const options = new Map();
  const layers = new Map();
  let selected = null;
  host.replaceChildren();
  /** Build a text-only element.
   * @param {HTMLElement} parent Container.
   * @param {string} tag Element type.
   * @param {string} cls Style.
   * @param {string} text Plain label.
   * @returns {HTMLElement} Appended node. */
  function node(parent, tag, cls, text = "") {
    const child = doc.createElement(tag);
    child.className = cls;
    child.textContent = text;
    if (tag === "button") child.type = "button";
    parent.append(child);
    return child;
  }
  node(
    host,
    "p",
    "small",
    "Bis zu 150 Wörter je Abschnitt, jeweils 75 Wörter Überlappung. Unter 80 Wörtern entfällt der lokale Wert. Bei 80 bis 149 Wörtern rückt der Wert rechnerisch näher an 50. Die Werte sind keine Wahrscheinlichkeiten.",
  );
  const tabs = node(host, "div", "pass-tabs");
  const description = node(host, "p", "pass-note");
  const filters = node(host, "div", "pass-filters");
  const note = node(host, "p", "pass-help");
  note.setAttribute("aria-live", "polite");
  const reader = node(host, "div", "pass-reader");
  reader.tabIndex = 0;
  reader.setAttribute("aria-label", "Originaltext mit Fundstellen");
  /** Rebuild only the visible source range using a sweep over span boundaries.
   * @returns {void} Keeps controls and their focus intact. */
  function paint() {
    const start = selected?.start ?? 0;
    const end = selected?.end ?? source.length;
    const events = new Map([
      [start, []],
      [end, []],
    ]);
    let count = 0;
    const counts = new Map();
    for (const hit of hits) {
      if (hit.end <= start || hit.start >= end) continue;
      counts.set(hit.kind, (counts.get(hit.kind) || 0) + 1);
      if (!enabled.has(hit.kind)) continue;
      count++;
      for (const point of [
        Math.max(start, hit.start),
        Math.min(end, hit.end),
      ]) {
        if (!events.has(point)) events.set(point, []);
        events.get(point).push(hit);
      }
    }
    for (const [key, button] of layers) {
      button.disabled = !counts.has(key);
      button.textContent = labels[key] + " · " + (counts.get(key) || 0);
    }
    note.textContent =
      count +
      " aktive Treffer im Ausschnitt. Bei Überlappung zeigt ein Klick alle Erklärungen.";
    reader.replaceChildren();
    reader.scrollTop = 0;
    const active = new Set();
    let last = start;
    for (const point of [...events.keys()].sort(
      /** Sort offsets.
       * @param {number} a First offset.
       * @param {number} b Second offset.
       * @returns {number} Order. */
      (a, b) => a - b,
    )) {
      if (point > last) {
        const part = source.slice(last, point);
        if (!active.size) reader.append(doc.createTextNode(part));
        else {
          const reasons = [];
          let kind = "";
          let value = part;
          for (const key of Object.keys(labels)) {
            for (const hit of active) {
              if (hit.kind !== key) continue;
              kind ||= key;
              reasons.push(labels[key] + " · " + hit.note);
              if (hit.label) value = "[" + hit.label + "]";
            }
          }
          const mark = node(reader, "button", "pass-mark " + kind, value);
          mark.title = reasons.join("\n");
          mark.setAttribute("aria-label", value + " · " + mark.title);
        }
      }
      for (const hit of events.get(point)) {
        if (hit.end <= point) active.delete(hit);
        else active.add(hit);
      }
      last = point;
    }
  }
  reader.onclick =
    /** Explain all active markers at the clicked position.
     * @param {Event} event Click.
     * @returns {void} Updates accessible detail. */
    (event) => {
      if (event.target.title) note.textContent = event.target.title;
    };
  /** Select the full source or a word window.
   * @param {object|null} item Range.
   * @returns {void} Refreshes the reader. */
  function select(item) {
    selected = item;
    for (const [entry, button] of options)
      button.setAttribute("aria-pressed", String(entry === item));
    description.textContent = "Gesamter Text · " + result.ws.length + " Wörter";
    if (item) {
      description.textContent =
        "Wörter " + item.first + "–" + item.last + " · ";
      if (item.score === undefined)
        description.textContent += "Zu kurz für einen lokalen Wert.";
      else
        description.textContent +=
          item.score +
          "/100 · " +
          (item.reason || "Keine besonderen Hinweise.");
    }
    paint();
  }
  for (const item of [null, ...windows]) {
    let title = "Gesamt";
    if (item) {
      title = item.first + "–" + item.last + " · ";
      if (item.score === undefined) title += "zu kurz";
      else title += item.score + "/100";
    }
    const button = node(tabs, "button", "", title);
    options.set(item, button);
    button.onclick =
      /** Show the selected passage.
       * @returns {void} Updates the reading pane. */
      () => select(item);
  }
  for (const [key, label] of Object.entries(labels)) {
    const button = node(filters, "button", key, label);
    layers.set(key, button);
    enabled.add(key);
    button.setAttribute("aria-pressed", String(enabled.has(key)));
    button.onclick =
      /** Toggle a single marker layer.
       * @returns {void} Redraws the visible range. */
      () => {
        if (enabled.has(key)) enabled.delete(key);
        else enabled.add(key);
        button.setAttribute("aria-pressed", String(enabled.has(key)));
        paint();
      };
  }
  select(null);
}
