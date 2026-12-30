import { cleanCopy, formatHints } from "../analysis/forensics.js";

/** Present technical findings and a user-controlled local copy.
 * @param {HTMLElement} root Main application.
 * @param {string} source Unchanged text.
 * @param {Array} hits Unicode scan.
 * @returns {void} Attaches preview and copy controls. */
export function renderForensics(root, source, hits) {
  /** Resolve one control.
   * @param {string} id Identifier.
   * @returns {HTMLElement} Control. */
  function get(id) {
    return root.querySelector("#" + id);
  }
  const list = get("formatHints");
  list.replaceChildren();
  for (const hint of formatHints(source, hits)) {
    const li = root.ownerDocument.createElement("li");
    li.textContent = hint;
    list.append(li);
  }
  const preview = get("cleanPreview");
  const feedback = get("copyFeedback");
  /** Recompute exclusively from the source.
   * @returns {void} Displays the exact string to copy. */
  function update() {
    const { copy, changes } = cleanCopy(source, hits, {
      basic: get("cleanBasic").checked,
      zero: get("cleanZero").checked,
      nfc: get("cleanNFC").checked,
      direction: get("cleanDirection").checked,
      encoded: get("cleanEncoded").checked,
    });
    preview.value = copy;
    const items = [];
    for (const [key, count] of changes) items.push(key + " × " + count);
    get("changes").textContent =
      items.join(" · ") || "Keine Änderungen ausgewählt oder erforderlich.";
    feedback.textContent = "";
    get("copyClean").disabled = !copy.length;
  }
  get("cleanup").onchange = update;
  get("copyClean").onclick =
    /** Use clipboard only on explicit request.
     * @returns {Promise<void>} Reports success or offers manual copying. */
    async () => {
      const value = preview.value;
      try {
        await root.ownerDocument.defaultView.navigator.clipboard.writeText(
          value,
        );
        if (preview.value === value) feedback.textContent = "Kopiert.";
      } catch {
        preview.focus();
        preview.select();
        feedback.textContent =
          "Automatisches Kopieren nicht verfügbar. Bitte den markierten Text manuell kopieren.";
      }
    };
  update();
}
