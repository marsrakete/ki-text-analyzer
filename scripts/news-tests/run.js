import { parseArgs } from "node:util";
import { readFile } from "node:fs/promises";
import { createInterface } from "node:readline/promises";
import { resolve, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import {
  articleId,
  extractArticle,
  fetchText,
  parseFeed,
  shuffle,
} from "./source.js";
import {
  openRun,
  saveJson,
  statisticalResult,
  validateRecord,
} from "./store.js";
import { collectArticle } from "./chat.js";
import { createEvaluator } from "./evaluate.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "collect" },
    run: { type: "string" },
    count: { type: "string", default: "1" },
    article: { type: "string" },
    provider: { type: "string" },
    response: { type: "string" },
    model: { type: "string" },
    automatic: { type: "boolean", default: false },
  },
});
if (!values.run || !/^[a-zA-Z0-9_-]{1,80}$/.test(values.run)) {
  throw new Error(
    "Run-Name: 1–80 Buchstaben, Ziffern, Unterstriche oder Bindestriche.",
  );
}
const count = Number(values.count);
if (!Number.isSafeInteger(count) || count < 1 || count > 20) {
  throw new Error(
    "Count muss zwischen 1 und 20 liegen (pro Nachrichtenseite).",
  );
}
if (
  !["collect", "chats", "evaluate", "import", "review", "all"].includes(
    values.mode,
  )
) {
  throw new Error("Unbekannter Modus.");
}
const directory = resolve(root, ".tools/news-tests/runs", values.run);
const config = JSON.parse(
  await readFile(join(root, "config/news-tests.config.json"), "utf8"),
);
const run = await openRun(directory, config);
const settings = {
  ...run.config,
  providers: config.providers,
  messages: config.messages,
};

/** Resolve an article path strictly within this run's private directory.
 * @param {string} id SHA-256 article identifier.
 * @returns {string} Article JSON path. */
function recordPath(id) {
  if (!/^[a-f0-9]{64}$/.test(id)) {
    throw new Error("Ungültige Artikel-ID.");
  }
  const path = resolve(directory, "articles", id + ".json");
  if (!path.startsWith(directory + sep)) {
    throw new Error("Ungültiger Ausgabepfad.");
  }
  return path;
}

/** Sample public articles independently per publisher, logging skips and retaining paired originals.
 * @returns {Promise<void>} Stores up to Count articles per publisher without overwriting prior selections. */
async function collect() {
  for (const source of settings.sources) {
    let selected = 0;
    for (const entry of run.articles) {
      if (entry.source === source.id) {
        selected++;
      }
    }
    if (selected >= count) {
      continue;
    }
    try {
      const feedHosts = [new URL(source.feedUrl).hostname];
      const feed = await fetchText(source.feedUrl, feedHosts);
      const candidates = shuffle(parseFeed(feed, source, settings.maxAgeDays));
      let attempts = 0;
      for (const candidate of candidates) {
        if (selected >= count || attempts >= 20) {
          break;
        }
        const id = articleId(candidate.url);
        if (
          run.articles.some(
            /** Identify an already selected URL.
             * @param {object} item Existing article index entry.
             * @returns {boolean} True for this identifier. */
            (item) => item.id === id,
          )
        ) {
          continue;
        }
        attempts++;
        try {
          const article = extractArticle(
            await fetchText(candidate.url, source.hosts),
            settings,
          );
          const record = {
            schemaVersion: 1,
            id,
            source: {
              ...candidate,
              name: source.name,
              feedUrl: source.feedUrl,
              fetchedAt: new Date().toISOString(),
              authorship: "publisher_original_unverified",
            },
            original: { ...article, analysis: statisticalResult(article.text) },
            prompt: settings.prompt.replace("{article}", article.text),
            rewrites: [],
          };
          await saveJson(recordPath(id), record);
          run.articles.push({ id, source: source.id, title: candidate.title });
          selected++;
          console.log(
            source.name +
              ": gespeichert (" +
              article.wordCount +
              " Wörter) – " +
              candidate.title,
          );
        } catch (error) {
          run.events.push({
            time: new Date().toISOString(),
            source: source.id,
            url: candidate.url,
            status: "skipped",
            reason: error.message,
          });
        }
        await saveJson(join(directory, "run.json"), run);
      }
      if (selected < count) {
        console.warn(
          source.name +
            ": nur " +
            selected +
            " geeignete Artikel; siehe run.json.",
        );
      }
    } catch (error) {
      run.events.push({
        time: new Date().toISOString(),
        source: source.id,
        status: "feed_failed",
        reason: error.message,
      });
      console.warn(source.name + ": " + error.message);
    }
    await saveJson(join(directory, "run.json"), run);
  }
}

/** Run visible chat sessions in parallel per article in automatic mode with operator handoff at login, consent and response review.
 * @returns {Promise<boolean>} True after completion, false after an explicit stop or automatic failure. */
async function chats() {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: false });
    const context = await browser.newContext();
    for (const entry of run.articles) {
      const path = recordPath(entry.id);
      const record = validateRecord(JSON.parse(await readFile(path, "utf8")));
      const keepGoing = await collectArticle({
        context,
        config: settings,
        record,
        path,
        directory,
        automatic: values.automatic,
        /** Read one workflow choice from the operator's terminal.
         * @param {string} message Prompt text from configuration.
         * @returns {Promise<string>} Operator's answer. */
        ask: (message) => terminal.question(message),
      });
      if (!keepGoing) {
        return false;
      }
    }
  } finally {
    if (browser) {
      await browser.close();
    }
    terminal.close();
  }
  return true;
}

/** Import a manually copied response when a chat UI cannot be automated.
 * @returns {Promise<void>} Stores text and explicit manual provenance for one selected article/provider. */
async function importResponse() {
  if (
    !values.response ||
    !["chatgpt", "gemini"].includes(values.provider) ||
    !run.articles.some(
      /** Validate membership in this run.
       * @param {object} article Existing index entry.
       * @returns {boolean} True for the requested article ID. */
      (article) => article.id === values.article,
    )
  ) {
    throw new Error(
      "Import benötigt ArticleId, Provider und ResponseFile aus diesem Durchlauf.",
    );
  }
  const path = recordPath(values.article);
  const record = validateRecord(JSON.parse(await readFile(path, "utf8")));
  const text = (await readFile(resolve(values.response), "utf8"))
    .replace(/^\uFEFF/, "")
    .trim();
  if (text.length < 100) {
    throw new Error("Importierte Antwort ist zu kurz.");
  }
  record.rewrites.push({
    provider: values.provider,
    status: "accepted",
    acquisition: "manual_import",
    generatedAt: null,
    importedAt: new Date().toISOString(),
    model: {
      visibleLabel: values.model || settings.messages.modelUnknown,
      exactVersion: null,
      versionVerified: false,
    },
    prompt: record.prompt,
    text,
  });
  await saveJson(path, record);
}

/** Review automatically captured answers locally after the unattended collection.
 * @returns {Promise<void>} Saves accepted/rejected decisions without contacting providers. */
async function reviewAnswers() {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    for (const entry of run.articles) {
      const path = recordPath(entry.id);
      const record = validateRecord(JSON.parse(await readFile(path, "utf8")));
      for (const rewrite of record.rewrites) {
        if (rewrite.status !== "unreviewed") {
          continue;
        }
        console.log(
          "\n" +
            record.source.title +
            " → " +
            rewrite.provider +
            "\n\n" +
            rewrite.text +
            "\n",
        );
        const choice = (await terminal.question(settings.messages.review))
          .trim()
          .toLowerCase();
        if (choice === "q") {
          return;
        }
        if (choice !== "" && choice !== "s") {
          return;
        }
        rewrite.status = "accepted";
        if (choice === "s") {
          rewrite.status = "skipped";
        }
        rewrite.reviewRequired = false;
        rewrite.reviewedAt = new Date().toISOString();
        await saveJson(path, record);
      }
    }
  } finally {
    terminal.close();
  }
}

/** Evaluate originals and accepted rewrites with the actual app and save a paired summary.
 * @returns {Promise<void>} Stores analyses and text-free comparisons; makes no threshold changes. */
async function evaluate() {
  if (!run.articles.length) {
    throw new Error("Keine Artikel vorhanden. Zuerst Collect ausführen.");
  }
  const evaluator = await createEvaluator(root);
  const summary = {
    evaluatedAt: new Date().toISOString(),
    originalsAreVerifiedHuman: false,
    modelVersionsVerified: false,
    originals: [],
    pairs: [],
    skipped: [],
  };
  try {
    for (const entry of run.articles) {
      const path = recordPath(entry.id);
      const record = validateRecord(JSON.parse(await readFile(path, "utf8")));
      console.log(
        "Lokale Analyse: " + record.source.name + " – " + record.source.title,
      );
      record.original.analysis = await evaluator.evaluate(record.original.text);
      summary.originals.push({
        articleId: record.id,
        source: record.source.source,
        score: record.original.analysis.score,
        words: record.original.analysis.wordCount,
        synthid: record.original.analysis.synthid,
        sourceFingerprint: record.original.analysis.sourceFingerprint,
      });
      for (const rewrite of record.rewrites) {
        if (["accepted", "unreviewed"].includes(rewrite.status)) {
          rewrite.analysis = await evaluator.evaluate(rewrite.text);
          summary.pairs.push({
            articleId: record.id,
            source: record.source.source,
            provider: rewrite.provider,
            reviewStatus: rewrite.status,
            model: rewrite.model,
            originalScore: record.original.analysis.score,
            rewriteScore: rewrite.analysis.score,
            difference: rewrite.analysis.score - record.original.analysis.score,
            originalWords: record.original.analysis.wordCount,
            rewriteWords: rewrite.analysis.wordCount,
          });
        } else {
          summary.skipped.push({
            articleId: record.id,
            provider: rewrite.provider,
            status: rewrite.status,
            error: rewrite.error || null,
          });
        }
      }
      await saveJson(path, record);
    }
    await saveJson(join(directory, "summary.json"), summary);
  } finally {
    await evaluator.close();
  }
}

if (values.mode === "collect" || values.mode === "all") {
  await collect();
}
let stopped = false;
if (values.mode === "chats" || values.mode === "all") {
  if (!run.articles.length) {
    throw new Error(
      "Keine Artikel vorhanden. Zuerst Collect ausführen und run.json prüfen.",
    );
  }
  stopped = !(await chats());
}
if (values.mode === "import") {
  await importResponse();
}
if (values.mode === "review") {
  await reviewAnswers();
}
if (!stopped && (values.mode === "evaluate" || values.mode === "all")) {
  await evaluate();
}
console.log("Lokale Testsammlung: " + directory);
