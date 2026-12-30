import { join } from "node:path";
import { saveJson } from "./store.js";

/** Locate one visible, enabled composer without guessing hidden UI state.
 * @param {import('@playwright/test').Page} page Visible chat page.
 * @param {string} selector Configured input selector.
 * @returns {Promise<object>} Ready locator or an actionable error. */
export async function composerFor(page, selector) {
  const inputs = page.locator(selector);
  for (const input of await inputs.all()) {
    if ((await input.isVisible()) && (await input.isEnabled())) {
      return input;
    }
  }
  throw new Error(
    "Kein nutzbares Chat-Eingabefeld. Anmeldung, Limit oder Seitenänderung prüfen.",
  );
}

/** Read a visible model label; never infer an exact version from the service name.
 * @param {import('@playwright/test').Page} page Chat page.
 * @param {object} provider Configured model-label selector.
 * @param {string} unknown Fallback for a missing model label.
 * @returns {Promise<object>} Observed label with explicitly unverified version. */
export async function observedModel(page, provider, unknown) {
  let label = unknown;
  for (const element of await page.locator(provider.modelLabel).all()) {
    if (await element.isVisible()) {
      const aria = await element.getAttribute("aria-label");
      const text = await element.innerText();
      label = aria || text || unknown;
      break;
    }
  }
  return {
    visibleLabel: label,
    exactVersion: null,
    versionVerified: false,
    observedAt: new Date().toISOString(),
  };
}

/** Wait for stable visible text and, in automatic mode, an explicit completion signal.
 * @param {import('@playwright/test').Page} page Chat page.
 * @param {string} selector Answer-only selector, excluding the submitted prompt.
 * @param {number} timeoutMs Maximum wait; never retries a dispatched prompt.
 * @param {string|null} completionSelector Explicit completion signal required for automatic capture.
 * @returns {Promise<string>} Stable visible answer or timeout. */
export async function waitForAnswer(
  page,
  selector,
  timeoutMs = 180000,
  completionSelector = null,
) {
  const start = Date.now();
  let previous = "";
  let stable = 0;
  while (Date.now() - start < timeoutMs) {
    const answer = page.locator(selector).last();
    if ((await answer.count()) && (await answer.isVisible())) {
      const text = (await answer.innerText()).trim();
      const unfinished = await answer.evaluate(
        /** Check the current anonymous layout's explicit completion marker.
         * @param {Element} element Matched answer content.
         * @returns {boolean} True while an identified modern assistant turn is incomplete. */
        (element) => {
          const turn = element.closest('[data-message-role="assistant"]');
          if (turn && turn.hasAttribute("data-assistant-content-started")) {
            return !turn.hasAttribute("data-message-complete");
          }
          return false;
        },
      );
      const stopping = page.getByRole("button", {
        name: /Stop generating|Stop response|Generierung stoppen|Antwort stoppen|Antwort anhalten/i,
      });
      let busy = unfinished;
      if (completionSelector) {
        let completed = false;
        for (const signal of await page.locator(completionSelector).all()) {
          if ((await signal.isVisible()) && (await signal.isEnabled())) {
            completed = true;
          }
        }
        if (!completed) {
          busy = true;
        }
      }
      for (const button of await stopping.all()) {
        if (await button.isVisible()) {
          busy = true;
        }
      }
      if (text.length >= 100 && text === previous && !busy) {
        stable++;
      } else {
        stable = 0;
      }
      previous = busy ? "" : text;
      if (stable >= (completionSelector ? 2 : 5)) {
        return text;
      }
    } else {
      stable = 0;
      previous = "";
    }
    await page.waitForTimeout(1000);
  }
  throw new Error(
    "Antwort nicht eindeutig erkannt. Nicht erneut senden; Antwort im Browser prüfen.",
  );
}

/** Wait for a usable composer, pausing only for actual blockers in automatic mode.
 * @param {object} page Visible provider page.
 * @param {object} provider Composer and blocker selectors.
 * @param {Function} ask Operator prompt used only after a blocker.
 * @param {object} messages Centralized workflow messages.
 * @returns {Promise<object>} Ready composer, explicit skip, or stop decision. */
async function automaticComposer(page, provider, ask, messages) {
  while (true) {
    try {
      const deadline = Date.now() + 15000;
      while (Date.now() < deadline) {
        if (provider.cookieBanner) {
          const banner = page.locator(provider.cookieBanner);
          for (const label of provider.cookieRejectLabels || []) {
            const button = banner.getByRole("button", {
              name: label,
              exact: true,
            });
            if ((await button.count()) && (await button.isVisible())) {
              await button.click();
              break;
            }
          }
        }
        for (const blocker of await page.locator(provider.blockers).all()) {
          if (await blocker.isVisible()) {
            throw new Error(messages.blockerDetected);
          }
        }
        for (const input of await page.locator(provider.composer).all()) {
          if ((await input.isVisible()) && (await input.isEnabled())) {
            return { status: "ready", composer: input };
          }
        }
        await page.waitForTimeout(500);
      }
      throw new Error(messages.composerMissing);
    } catch (error) {
      console.warn(error.message);
      const command = (await ask(messages.automaticBlocked))
        .trim()
        .toLowerCase();
      if (command === "q") {
        return { status: "stop" };
      }
      if (command === "s") {
        return { status: "skip" };
      }
      if (command !== "") {
        return { status: "stop" };
      }
    }
  }
}

/** Generate responses with manual review or automatic completion checks.
 * @param {object} options Browser context, config, record, output and terminal prompt. Optional attempts and label adapt other text collections without inventing an original article.
 * @returns {Promise<boolean>} False if the operator requests stopping the run. */
export async function rewriteArticle({
  context,
  config,
  record,
  path,
  directory,
  ask,
  automatic = false,
  continueOnError = false,
  persist = saveJson,
  attempts = record.rewrites,
  label = record.source,
}) {
  for (const provider of config.providers) {
    let alreadyAccepted = false;
    for (const prior of attempts) {
      if (
        prior.provider === provider.id &&
        (["accepted", "unreviewed"].includes(prior.status) || prior.submittedAt)
      ) {
        alreadyAccepted = true;
      }
    }
    if (alreadyAccepted) {
      continue;
    }
    const started = Date.now();
    const page = await context.newPage();
    const runtimeErrors = [];
    /** Retain runtime failures as diagnostics instead of silently losing initialization errors.
     * @param {Error} error Browser runtime failure.
     * @returns {void} Appends a message to this attempt's diagnostics. */
    function captureError(error) {
      runtimeErrors.push(error.message);
    }
    page.on("pageerror", captureError);
    const attempt = {
      provider: provider.id,
      status: "failed",
      submittedAt: null,
      generatedAt: null,
      model: null,
      adapter: {
        composer: provider.composer,
        answer: provider.answer,
        completion: provider.completion || null,
      },
      prompt: record.prompt,
      text: null,
      runtimeErrors,
    };
    try {
      await page.goto(provider.url, {
        waitUntil: "domcontentloaded",
        timeout: 40000,
      });
      console.log(
        "\n" +
          label.name +
          ": " +
          label.title +
          " → " +
          provider.id,
      );
      let command = "";
      let prepared;
      if (automatic) {
        prepared = await automaticComposer(
          page,
          provider,
          ask,
          config.messages,
        );
        if (prepared.status === "stop") {
          return false;
        }
        if (prepared.status === "skip") {
          command = "s";
        }
      } else {
        command = (await ask(config.messages.browserReady))
          .trim()
          .toLowerCase();
      }
      if (command === "q") {
        return false;
      }
      if (command !== "" && command !== "s") {
        throw new Error("Unbekannte Auswahl; Prompt nicht gesendet.");
      }
      if (command === "s") {
        attempt.status = "skipped";
      } else {
        let composer;
        if (automatic) {
          composer = prepared.composer;
        } else {
          composer = await composerFor(page, provider.composer);
        }
        attempt.model = await observedModel(
          page,
          provider,
          config.messages.modelUnknown,
        );
        if (automatic && !provider.completion) {
          throw new Error(config.messages.completionMissing);
        }
        await composer.fill(record.prompt);
        attempt.submittedAt = new Date().toISOString();
        attempts.push(attempt);
        await persist(path, record);
        await composer.press("Enter");
        let completionSelector = null;
        if (automatic) {
          if (!provider.completion) {
            throw new Error(config.messages.completionMissing);
          }
          completionSelector = provider.completion;
        }
        const verified = await waitForAnswer(page, provider.answer, 180000, completionSelector);
        let review = "";
        if (!automatic) {
          review = (await ask(config.messages.review)).trim().toLowerCase();
        }
        if (review === "q") {
          attempt.error = "Antwort nicht übernommen; Bediener hat beendet.";
          return false;
        }
        if (review !== "" && review !== "s") {
          throw new Error("Unbekannte Auswahl; Antwort nicht übernommen.");
        }
        if (review === "s") {
          attempt.status = "skipped";
        } else {
          const text = automatic ? verified :
            (await page.locator(provider.answer).last().innerText()).trim();
          attempt.text = text;
          attempt.generatedAt = new Date().toISOString();
          attempt.status = automatic ? "unreviewed" : "accepted";
          attempt.completionVerifiedByOperator = !automatic;
          attempt.completionVerifiedBySignal = automatic;
          attempt.reviewRequired = automatic;
          attempt.conversationUrl = page.url();
          attempt.modelAfter = await observedModel(
            page,
            provider,
            config.messages.modelUnknown,
          );
          const screenshot =
            record.id + "-" + provider.id + "-" + Date.now() + ".png";
          await page.screenshot({ path: join(directory, screenshot) });
          attempt.screenshot = screenshot;
        }
      }
    } catch (error) {
      attempt.error = error.message;
      console.warn(provider.id + ": " + error.message);
      if (automatic) {
        if (continueOnError) {
          if (!page.isClosed()) {
            for (const blocker of await page.locator(provider.blockers).all()) {
              if (await blocker.isVisible()) {
                await ask(config.messages.automaticFailed);
                return false;
              }
            }
          }
          continue;
        }
        await ask(config.messages.automaticFailed);
        return false;
      }
      await ask(config.messages.unavailable + " Enter zum Fortsetzen. ");
    } finally {
      attempt.durationMs = Date.now() - started;
      if (!attempts.includes(attempt) && attempt.status !== "failed") {
        attempts.push(attempt);
      }
      if (!attempts.includes(attempt) && attempt.error) {
        attempts.push(attempt);
      }
      await persist(path, record);
      await page.close();
    }
  }
  return true;
}

/** Run one article at a time with independent provider tabs.
 * @param {object} options Shared article and browser context.
 * @returns {Promise<boolean>} Whether to advance to the next article. */
export async function collectArticle(options) {
  if (!options.automatic) return rewriteArticle(options);
  let writes = Promise.resolve();
  let questions = Promise.resolve();
  let stopped = false;
  const results = await Promise.allSettled(options.config.providers.map((provider) =>
    rewriteArticle({
      ...options,
      config: { ...options.config, providers: [provider] },
      continueOnError: true,
      // Both tabs share a record and the atomic writer's temporary file.
      persist(path, record) {
        writes = writes.then(() => saveJson(path, record));
        return writes;
      },
      ask(message) {
        questions = questions.then(async () => {
          if (stopped) return "q";
          const reply = await options.ask(provider.id + " – " + message);
          stopped = reply.trim().toLowerCase() === "q" ||
            message === options.config.messages.automaticFailed;
          return reply;
        });
        return questions;
      },
    })
  ));
  const failure = results.find(result => result.status === "rejected");
  if (failure) throw failure.reason;
  return results.every(result => result.value);
}
