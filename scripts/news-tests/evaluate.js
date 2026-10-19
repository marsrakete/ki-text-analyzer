import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { chromium } from "@playwright/test";
import { statisticalResult } from "./store.js";
import { readFile, readdir } from "node:fs/promises";
import { createHash } from "node:crypto";
import { join } from "node:path";

/** Hash the complete local source tree so changed scoring code remains traceable.
 * @param {string} directory Source directory.
 * @param {object} hash Incremental SHA-256 hash.
 * @param {string} prefix Stable relative path prefix.
 * @returns {Promise<void>} Adds paths and bytes in stable lexical order. */
async function hashSources(directory, hash, prefix = "") {
  const names = (await readdir(directory, { withFileTypes: true })).sort(
    /** Sort source names independently of filesystem enumeration order.
     * @param {object} left Directory entry.
     * @param {object} right Directory entry.
     * @returns {number} Lexical ordering. */
    (left, right) => left.name.localeCompare(right.name, "en"),
  );
  for (const entry of names) {
    const path = join(directory, entry.name);
    const relative = prefix + entry.name;
    if (entry.isDirectory()) {
      await hashSources(path, hash, relative + "/");
    } else if (entry.name.endsWith(".js")) {
      hash.update(relative + "\0");
      hash.update(await readFile(path));
      hash.update("\0");
    }
  }
}

/** Reserve an available localhost port long enough to discover its number.
 * @returns {Promise<number>} Free port for the existing static development server. */
async function freePort() {
  const server = createServer();
  await new Promise(
    /** Resolve after binding an ephemeral localhost port.
     * @param {Function} resolve Promise resolver.
     * @param {Function} reject Promise rejecter.
     * @returns {void} Starts a short-lived listener. */
    (resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    },
  );
  const port = server.address().port;
  await new Promise(
    /** Release the temporary reservation.
     * @param {Function} resolve Promise resolver.
     * @returns {void} Closes the listener. */
    (resolve) => server.close(resolve),
  );
  return port;
}

/** Start the existing application server and a local-only evaluation browser.
 * @param {string} root Project root for server startup.
 * @returns {Promise<object>} Evaluate/close lifecycle; includes both automatic SynthID checks. */
export async function createEvaluator(root) {
  const sourceHash = createHash("sha256");
  await hashSources(join(root, "src"), sourceHash);
  const sourceFingerprint = sourceHash.digest("hex");
  const port = await freePort();
  const origin = "http://127.0.0.1:" + port;
  const child = spawn(process.execPath, ["scripts/serve.js"], {
    cwd: root,
    env: { ...process.env, PORT: String(port) },
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let browser;
  let serverError = "";
  /** Retain server startup diagnostics without printing article text.
   * @param {Buffer} data Process stderr chunk.
   * @returns {void} Accumulates startup diagnostics. */
  function captureStderr(data) {
    serverError += data.toString();
  }
  child.stderr.on("data", captureStderr);
  try {
    await new Promise(
      /** Wait for the existing server's readiness line or startup failure.
       * @param {Function} resolve Promise resolver.
       * @param {Function} reject Promise rejecter.
       * @returns {void} Installs bounded startup listeners. */
      (resolve, reject) => {
        const timer = setTimeout(
          /** Reject an unresponsive server startup.
           * @returns {void} Rejects the readiness promise. */
          () => reject(new Error("Lokaler Analyseserver startet nicht.")),
          10000,
        );
        child.once(
          "error",
          /** Report inability to launch the server.
           * @param {Error} error Launch failure.
           * @returns {void} Clears the timer and rejects startup. */
          (error) => {
            clearTimeout(timer);
            reject(error);
          },
        );
        child.once(
          "exit",
          /** Reject server exit before readiness.
           * @returns {void} Clears the timer and rejects startup. */
          () => {
            clearTimeout(timer);
            reject(new Error(serverError || "Analyseserver beendet."));
          },
        );
        child.stdout.once(
          "data",
          /** Complete startup after the server reports its listener.
           * @returns {void} Resolves startup. */
          () => {
            clearTimeout(timer);
            resolve();
          },
        );
      },
    );
    browser = await chromium.launch({ channel: "msedge", headless: true });
    const context = await browser.newContext();
    await context.route(
      "**/*",
      /** Prevent the local analyzer from sending data to third parties.
       * @param {object} route Browser request interception.
       * @returns {Promise<void>} Continues local requests or blocks external ones. */
      async (route) => {
        if (new URL(route.request().url()).origin === origin) {
          await route.continue();
        } else {
          await route.abort();
        }
      },
    );
    const page = await context.newPage();
    const errors = [];
    /** Retain application initialization and runtime failures.
     * @param {Error} error Browser runtime error.
     * @returns {void} Records the error. */
    function capturePageError(error) {
      errors.push(error.message);
    }
    page.on("pageerror", capturePageError);
    await page.goto(origin);
    /** Analyze a complete text with the actual page and both local tokenizers.
     * @param {string} text Source text.
     * @returns {Promise<object>} Statistical metrics and visible SynthID reference findings. */
    async function evaluate(text) {
      await page.locator("#input").fill(text);
      await page.locator("#analyzeBtn").click();
      await page.waitForFunction(
        /** Determine whether the application completed the requested calculation.
         * @returns {boolean} True after the busy button is restored. */
        () => !document.getElementById("analyzeBtn").disabled,
        null,
        { timeout: 120000 },
      );
      if (errors.length) {
        throw new Error("Browserfehler: " + errors.join("; "));
      }
      const error = await page.locator("#analysisMessage").innerText();
      if (error.trim()) {
        throw new Error(error);
      }
      const synthid = await page.locator("#synthChecks tr").evaluateAll(
        /** Read both rendered reference findings without duplicating the scoring engine.
         * @param {Element[]} rows Actual result rows.
         * @returns {object[]} Named z-values and findings; unscorable checks retain their message. */
        (rows) => {
          const checks = [];
          for (const row of rows) {
            const cells = row.querySelectorAll("td");
            const value = Number(cells[1].textContent);
            let z = null;
            if (Number.isFinite(value)) {
              z = value;
            }
            checks.push({
              tokenizer: cells[0].textContent,
              z,
              finding: cells[2].textContent,
            });
          }
          return checks;
        },
      );
      const result = statisticalResult(text);
      const visibleScore = parseInt(
        await page.locator("#scoreText").innerText(),
        10,
      );
      if (result.score !== visibleScore || synthid.length !== 2) {
        throw new Error(
          "Analysevertrag verletzt: Punktwert oder beide Referenzbefunde fehlen.",
        );
      }
      return {
        ...result,
        evaluatedAt: new Date().toISOString(),
        synthid,
        synthidScope: "public_reference_keys_not_production_gemini",
        sourceRevision: process.env.NEWS_TESTS_REVISION || null,
        sourceFingerprint,
      };
    }
    /** Close the browser and only the server started by this evaluator.
     * @returns {Promise<void>} Releases owned resources. */
    async function close() {
      try {
        await browser.close();
      } finally {
        child.kill();
      }
    }
    return { evaluate, close };
  } catch (error) {
    if (browser) {
      await browser.close();
    }
    child.kill();
    throw error;
  }
}
