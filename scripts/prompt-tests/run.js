import { parseArgs } from "node:util";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline/promises";
import { chromium } from "@playwright/test";
import { saveJson } from "../news-tests/store.js";
import { rewriteArticle } from "../news-tests/chat.js";
import { createEvaluator } from "../news-tests/evaluate.js";
import {
  createPromptRun,
  createPromptRecord,
  validatePromptRun,
  validatePromptRecord,
  assessResponse,
  responseHash,
  summarizePromptRun,
} from "./collection.js";
import { renderPromptReport } from "./report.js";

const root = fileURLToPath(new URL("../../", import.meta.url));
const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "all" },
    run: { type: "string" },
    manual: { type: "boolean", default: false },
    task: { type: "string" },
    provider: { type: "string" },
    response: { type: "string" },
    model: { type: "string" },
  },
});
if (
  !/^[a-zA-Z0-9_-]{1,80}$/.test(values.run || "") ||
  ![
    "all",
    "prepare",
    "chats",
    "evaluate",
    "review",
    "report",
    "import",
  ].includes(values.mode)
) {
  throw new Error("Invalid run name or mode.");
}
const directory = resolve(root, ".tools/prompt-tests/runs", values.run);
const config = JSON.parse(
  await readFile(join(root, "config/prompt-tests.config.json"), "utf8"),
);
const chatConfig = JSON.parse(
  await readFile(join(root, "config/news-tests.config.json"), "utf8"),
);
const content = config.messages;
const manifestPath = join(directory, "run.json");
let run;
try {
  run = validatePromptRun(JSON.parse(await readFile(manifestPath, "utf8")));
} catch (error) {
  if (error.code !== "ENOENT" || !["all", "prepare"].includes(values.mode))
    throw error;
  run = createPromptRun(config);
  await mkdir(join(directory, "tasks"), { recursive: true });
  await saveJson(manifestPath, run);
}

/** Resolve one validated frozen task's output file.
 * @param {object} task Manifest task.
 * @returns {string} Private task file path. */
function taskPath(task) {
  return join(directory, "tasks", task.id + ".json");
}

/** Read and validate one response record against the frozen manifest.
 * @param {object} task Frozen task.
 * @returns {Promise<object>} Validated record. */
async function readRecord(task) {
  return validatePromptRecord(
    JSON.parse(await readFile(taskPath(task), "utf8")),
    task,
  );
}

/** Prepare missing task records without replacing prompts or existing responses.
 * @returns {Promise<void>} Creates only absent files. */
async function prepare() {
  await mkdir(join(directory, "tasks"), { recursive: true });
  for (const task of run.tasks) {
    try {
      await readRecord(task);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await saveJson(taskPath(task), createPromptRecord(task));
    }
  }
  console.log(content.prepared + " " + run.tasks.length);
}

/** Send each frozen assignment through the existing chat capture implementation.
 * @returns {Promise<boolean>} False after a stop; dispatched attempts are never automatically resent. */
async function chats() {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: false });
    const context = await browser.newContext();
    for (const task of run.tasks) {
      const record = await readRecord(task);
      const continued = await rewriteArticle({
        context,
        config: chatConfig,
        record,
        path: taskPath(task),
        directory,
        attempts: record.responses,
        label: { name: content.collectionName, title: task.title },
        automatic: !values.manual,
        /** Ask only when manual mode or a real provider blocker needs attention.
         * @param {string} message Existing chat adapter's message.
         * @returns {Promise<string>} Operator choice. */
        ask: (message) => terminal.question(message),
      });
      for (const answer of record.responses) {
        if (typeof answer.text === "string")
          answer.quality = assessResponse(answer.text, task);
      }
      await saveJson(taskPath(task), record);
      if (!continued) return false;
    }
    return true;
  } finally {
    try {
      if (browser) await browser.close();
    } finally {
      terminal.close();
    }
  }
}

/** Review captured responses locally; preserve automatic quality warnings.
 * @returns {Promise<void>} Saves explicit accepted/skipped decisions. */
async function review() {
  const terminal = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    for (const task of run.tasks) {
      const record = await readRecord(task);
      for (const answer of record.responses) {
        if (answer.status !== "unreviewed") continue;
        answer.quality = assessResponse(answer.text, task);
        console.log(
          "\n" + task.title + " → " + answer.provider + "\n\n" + answer.text,
        );
        const warnings = [];
        for (const flag of answer.quality.flags)
          warnings.push(content.flags[flag]);
        if (warnings.length)
          console.log(content.quality + " " + warnings.join("; "));
        const choice = (await terminal.question(content.review))
          .trim()
          .toLowerCase();
        if (choice !== "" && choice !== "s") return;
        answer.status = "accepted";
        if (choice === "s") answer.status = "skipped";
        answer.reviewRequired = false;
        answer.reviewedAt = new Date().toISOString();
        await saveJson(taskPath(task), record);
      }
    }
  } finally {
    terminal.close();
  }
}

/** Analyze captured texts using the real local application and both tokenizers.
 * @returns {Promise<void>} Stores analysis snapshots with source and response fingerprints. */
async function evaluate() {
  const records = [];
  let count = 0;
  for (const task of run.tasks) {
    const record = await readRecord(task);
    records.push(record);
    for (const answer of record.responses) {
      if (["accepted", "unreviewed"].includes(answer.status)) count++;
    }
  }
  if (!count) {
    console.log(content.noAnswers);
    return;
  }
  const evaluator = await createEvaluator(root);
  try {
    for (const record of records) {
      for (const answer of record.responses) {
        if (!["accepted", "unreviewed"].includes(answer.status)) continue;
        console.log(
          content.analyzing + " " + record.task.title + " → " + answer.provider,
        );
        answer.quality = assessResponse(answer.text, record.task);
        answer.analysis = {
          ...(await evaluator.evaluate(answer.text)),
          responseHash: responseHash(answer.text),
        };
        await saveJson(taskPath(record.task), record);
      }
    }
  } finally {
    await evaluator.close();
  }
}

/** Rescue a dispatched response by importing the operator's saved UTF-8 text.
 * @returns {Promise<void>} Appends an unreviewed manually imported response; sends no prompt. */
async function importResponse() {
  const task = run.tasks.find(
    /** Match only identifiers already frozen in this run.
     * @param {object} item Manifest task.
     * @returns {boolean} True for the requested task. */
    (item) => item.id === values.task,
  );
  if (
    !task ||
    !["gemini", "chatgpt"].includes(values.provider) ||
    !values.response
  ) {
    throw new Error("Import requires PromptId, Provider and ResponseFile.");
  }
  const text = (await readFile(resolve(values.response), "utf8"))
    .replace(/^\uFEFF/, "")
    .trim();
  if (!text) throw new Error("Empty imported response.");
  const record = await readRecord(task);
  record.responses.push({
    provider: values.provider,
    status: "unreviewed",
    acquisition: "manual_import",
    importedAt: new Date().toISOString(),
    generatedAt: null,
    prompt: record.prompt,
    text,
    model: {
      visibleLabel: values.model || chatConfig.messages.modelUnknown,
      exactVersion: null,
      versionVerified: false,
      observedAt: new Date().toISOString(),
    },
    reviewRequired: true,
    quality: assessResponse(text, task),
  });
  await saveJson(taskPath(task), record);
}

/** Write local text-free JSON and template-based Markdown from current records.
 * @returns {Promise<void>} Refreshes reports without changing records or contacting providers. */
async function report() {
  const records = [];
  for (const task of run.tasks) {
    try {
      records.push(await readRecord(task));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  const summary = summarizePromptRun(run, records);
  const template = await readFile(
    join(root, "templates/prompt-report.md"),
    "utf8",
  );
  const markdown = renderPromptReport(summary, content, template, values.run);
  const output = join(directory, "reports");
  await mkdir(output, { recursive: true });
  await saveJson(join(output, "auswertung.json"), summary);
  await writeFile(join(output, "auswertung.md"), markdown, "utf8");
  const overview = [];
  for (const [key, count] of Object.entries(summary.coverage)) {
    overview.push({
      [content.coverageHeaders[0]]: content.coverageLabels[key],
      [content.coverageHeaders[1]]: count,
    });
  }
  console.table(overview);
  console.log(content.reportSaved + " " + join(output, "auswertung.md"));
}

if (["prepare", "all"].includes(values.mode)) await prepare();
let continued = true;
if (["chats", "all"].includes(values.mode)) continued = await chats();
if (values.mode === "import") await importResponse();
if (values.mode === "review") await review();
if (continued && ["evaluate", "all"].includes(values.mode)) await evaluate();
if (continued && ["report", "evaluate", "all"].includes(values.mode))
  await report();
console.log(content.saved + " " + directory);
