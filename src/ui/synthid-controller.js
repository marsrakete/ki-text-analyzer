import {
  parseSynthKeys,
  parseManualTokenIds,
  validateConfiguration,
} from "../synthid/validation.js";
import { format } from "../content/de.js";
import { DEFAULT_SYNTH_PARAMETERS } from "../content/synthid-config.js";

/** Connect SynthID controls using injected registry, scorer and view.
 * @param {object} config Input elements, dependencies, content and demo configuration.
 * @returns {object} Automatic checks, reference demo, cache clearing and teardown actions. */
export function createSynthIDController({
  elements,
  registry,
  score,
  view,
  messages,
  defaults,
  demoTokens,
}) {
  let generation = 0;
  /** Invalidate results after input or configuration changes.
   * @returns {void} Hides stale results. */
  function invalidate() {
    generation++;
    view.invalidate();
    view.busy("analyze", false);
  }
  /** Run both adapters on source text, independently of manual demo IDs.
   * @param {string} text Source text to tokenize locally.
   * @returns {Promise<object[]>} Both named results, including individual failures. */
  async function analyzeBoth(text) {
    const current = ++generation;
    view.invalidate();
    view.busy("analyze", true);
    const checks = [];
    try {
      const keys = parseSynthKeys(elements.keys.value);
      const ngramLen = Number(elements.ngram.value);
      const historySize = Number(elements.history.value);
      validateConfiguration(keys, ngramLen, historySize);
      if (!text.trim()) {
        throw new Error(messages.enterText);
      }
      const addBos = elements.bos.checked;
      for (const name of ["gpt2", "gemma"]) {
        try {
          view.preparing(name);
          const tokenizer = await registry.get(name);
          if (current !== generation) {
            return [];
          }
          view.ready(tokenizer);
          const ids = tokenizer.encode(text, { addBos });
          const result = await score(ids, keys, ngramLen, historySize);
          checks.push({ name, result, count: ids.length, keys, ngramLen });
        } catch (error) {
          checks.push({ name, error: error.message });
        }
        if (current !== generation) {
          return [];
        }
      }
      view.renderChecks(checks);
      return checks;
    } catch (error) {
      if (current === generation) {
        view.error(format(messages.synthError, error.message));
      }
      return [
        { name: "gpt2", error: error.message },
        { name: "gemma", error: error.message },
      ];
    } finally {
      if (current === generation) {
        view.busy("analyze", false);
      }
    }
  }
  /** Score manual IDs separately, or automatically run both text adapters.
   * @returns {Promise<void>} Resolves after result or error handling. */
  async function analyze() {
    if (!elements.tokens.value.trim()) {
      return analyzeBoth(elements.input.value);
    }
    const current = ++generation;
    view.invalidate();
    view.busy("analyze", true);
    try {
      const keys = parseSynthKeys(elements.keys.value);
      const ngramLen = Number(elements.ngram.value),
        historySize = Number(elements.history.value);
      validateConfiguration(keys, ngramLen, historySize);
      const ids = parseManualTokenIds(elements.tokens.value);
      const source = messages.manualSource;
      const result = await score(ids, keys, ngramLen, historySize);
      if (current === generation) {
        view.render({
          result,
          count: ids.length,
          source,
          keys,
          ngramLen,
        });
      }
    } catch (error) {
      if (generation === current) {
        view.error(format(messages.synthError, error.message));
      }
    } finally {
      if (current === generation) {
        view.busy("analyze", false);
      }
    }
  }
  /** Clear local model cache and tokenizer instances.
   * @returns {Promise<void>} Resolves after cache clearing or a visible error. */
  async function clearCache() {
    const current = ++generation;
    view.busy("clear", true);
    try {
      await registry.clear();
      if (current === generation) {
        view.reset();
      }
    } catch (error) {
      if (current === generation) {
        view.error(format(messages.cacheError, error.message));
      }
    } finally {
      view.busy("clear", false);
    }
  }
  /** Insert the supplied positive reference demo.
   * @returns {void} Updates demo fields and status. */
  function demo() {
    invalidate();
    elements.tokens.value = demoTokens.join(",");
    elements.keys.value = defaults.join(",");
    elements.ngram.value = String(DEFAULT_SYNTH_PARAMETERS.ngramLen);
    elements.history.value = String(DEFAULT_SYNTH_PARAMETERS.historySize);
    view.status(messages.demoLoaded);
  }
  /** Return from manual demo IDs to automatic tokenization.
   * @returns {void} Clears demo input and invalidates its result. */
  function clearDemo() {
    elements.tokens.value = "";
    invalidate();
    view.status(messages.demoCleared);
  }
  const bindings = [
    [elements.analyze, "click", analyze],
    [elements.clearCache, "click", clearCache],
    [elements.demo, "click", demo],
    [elements.clearDemo, "click", clearDemo],
  ];
  for (const input of [
    elements.input,
    elements.tokens,
    elements.keys,
    elements.ngram,
    elements.history,
  ]) {
    bindings.push([input, "input", invalidate]);
  }
  for (const input of [elements.choice, elements.bos]) {
    bindings.push([input, "change", invalidate]);
  }
  for (const button of [elements.sample, elements.clearInput]) {
    bindings.push([button, "click", invalidate]);
  }
  for (const [element, event, handler] of bindings) {
    element.addEventListener(event, handler);
  }
  /** Remove event handlers and invalidate any pending render.
   * @returns {void} Disconnects this controller. */
  function destroy() {
    generation++;
    for (const [element, event, handler] of bindings) {
      element.removeEventListener(event, handler);
    }
  }
  return {
    analyzeBoth,
    analyze,
    clearCache,
    demo,
    clearDemo,
    destroy,
  };
}
