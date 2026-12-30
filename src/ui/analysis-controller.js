import { format } from "../content/de.js";

/** Connect analysis actions and reject stale asynchronous results.
 * @param {object} config Elements, view, analysis/compression functions and sample text.
 * @returns {{analyze: Function, clear: Function, sample: Function, destroy: Function}} Controller API. */
export function createAnalysisController({
  elements,
  view,
  analyzeText,
  compress,
  sampleText,
  messages,
  synthid,
}) {
  let generation = 0;
  /** Analyze the current input after validating its presence.
   * @returns {Promise<void>} Resolves after rendering or handling an error. */
  async function analyze() {
    const current = ++generation;
    const text = elements.input.value;
    if (!text.trim() && !/[\ufeff\u00a0\u202f]/u.test(text)) {
      view.busy(false);
      view.error(messages.enterText);
      return;
    }
    view.busy(true);
    try {
      const result = analyzeText(text);
      const compression = await compress(result.analysisText ?? text);
      if (current !== generation) {
        return;
      }
      if (synthid) {
        result.synthChecks = await synthid.analyzeBoth(text);
      }
      if (current === generation && elements.input.value === text) {
        view.render(text, result, compression);
      }
    } catch (error) {
      if (current === generation) {
        view.error(format(messages.analysisError, error.message));
      }
    } finally {
      if (current === generation) {
        view.busy(false);
      }
    }
  }
  /** Invalidate pending calculations and hide their output.
   * @returns {void} Updates state and button. */
  function invalidate() {
    generation++;
    view.busy(false);
    view.clear();
  }
  /** Clear source text and results.
   * @returns {void} Updates the input and view. */
  function clear() {
    elements.input.value = "";
    invalidate();
  }
  /** Insert the supplied example text.
   * @returns {void} Updates the input and view. */
  function sample() {
    elements.input.value = sampleText;
    invalidate();
  }
  elements.analyze.addEventListener("click", analyze);
  elements.clear.addEventListener("click", clear);
  elements.sample.addEventListener("click", sample);
  elements.input.addEventListener("input", invalidate);
  const configurationBindings = [];
  /** Discard pending results after reference settings change, keeping controls accessible.
   * @returns {void} Invalidates the combined assessment without hiding settings. */
  function invalidateConfiguration() {
    generation++;
    view.busy(false);
    if (view.invalidateSynth) {
      view.invalidateSynth();
    }
  }
  for (const input of elements.configuration || []) {
    for (const event of ["input", "change"]) {
      input.addEventListener(event, invalidateConfiguration);
      configurationBindings.push([input, event]);
    }
  }
  for (const button of elements.configurationActions || []) {
    button.addEventListener("click", invalidateConfiguration);
    configurationBindings.push([button, "click"]);
  }
  /** Remove event listeners and invalidate pending work.
   * @returns {void} Disconnects the controller. */
  function destroy() {
    generation++;
    elements.analyze.removeEventListener("click", analyze);
    elements.clear.removeEventListener("click", clear);
    elements.sample.removeEventListener("click", sample);
    elements.input.removeEventListener("input", invalidate);
    for (const [input, event] of configurationBindings) {
      input.removeEventListener(event, invalidateConfiguration);
    }
  }
  return {
    analyze,
    clear,
    sample,
    destroy,
  };
}
