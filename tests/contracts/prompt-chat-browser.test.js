import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "@playwright/test";
import { rewriteArticle } from "../../scripts/news-tests/chat.js";
import {
  createPromptRun,
  createPromptRecord,
  validatePromptRecord,
  assessResponse,
} from "../../scripts/prompt-tests/collection.js";
import { createEvaluator } from "../../scripts/news-tests/evaluate.js";

test(
  "free generation captures both chats into responses without an original and never resends",
  { timeout: 60000 },
  async () => {
    const config = JSON.parse(
      await readFile("config/news-tests.config.json", "utf8"),
    );
    const prompts = JSON.parse(
      await readFile("config/prompt-tests.config.json", "utf8"),
    );
    const task = createPromptRun(prompts).tasks[0];
    const record = createPromptRecord(task);
    const html = await readFile("tests/fixtures/news-chat.html", "utf8");
    const directory = await mkdtemp(join(tmpdir(), "prompt-chat-"));
    const browser = await chromium.launch({
      channel: "msedge",
      headless: true,
    });
    const errors = [];
    try {
      const context = await browser.newContext();
      await context.route("https://prompt-fixture.example/**", (route) =>
        route.fulfill({ contentType: "text/html", body: html }),
      );
      context.on("page", (page) =>
        page.on("pageerror", (error) => errors.push(error.message)),
      );
      for (const provider of config.providers)
        provider.url = "https://prompt-fixture.example/" + provider.id;
      const path = join(directory, "task.json");
      const options = {
        context,
        config,
        record,
        path,
        directory,
        attempts: record.responses,
        label: { name: prompts.messages.collectionName, title: task.title },
        automatic: true,
        ask: async () => {
          throw new Error("Unexpected automatic confirmation");
        },
      };
      assert.equal(await rewriteArticle(options), true);
      assert.equal(record.responses.length, 2);
      for (const response of record.responses) {
        assert.equal(response.status, "unreviewed");
        assert.equal(response.prompt, task.prompt);
        assert.equal(response.reviewRequired, true);
        assert.ok(response.modelAfter);
        assert.ok(response.screenshot);
        assert.ok(
          assessResponse(response.text, task).flags.includes("too_short"),
        );
      }
      const saved = JSON.parse(await readFile(path, "utf8"));
      validatePromptRecord(saved, task);
      assert.equal(saved.original, undefined);
      assert.equal(saved.rewrites, undefined);
      assert.equal(saved.responses.length, 2);
      assert.equal(await rewriteArticle(options), true);
      assert.equal(record.responses.length, 2);
      record.responses[0].status = "failed";
      record.responses[0].text = null;
      assert.equal(await rewriteArticle(options), true);
      assert.equal(record.responses.length, 2);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      await rm(directory, { recursive: true, force: true });
    }
  },
);

test(
  "generated text uses the real local analyzer with both SynthID adapters",
  { timeout: 60000 },
  async () => {
    const evaluator = await createEvaluator(process.cwd());
    try {
      const text =
        "Eine Reisende findet einen Brief im Zug. Sie liest ihn und schaut aus dem Fenster. ".repeat(
          28,
        );
      const result = await evaluator.evaluate(text);
      assert.ok(Number.isFinite(result.score));
      assert.equal(result.synthid.length, 2);
      assert.ok(result.synthid.every((check) => Number.isFinite(check.z)));
      assert.match(result.sourceFingerprint, /^[a-f0-9]{64}$/);
    } finally {
      await evaluator.close();
    }
  },
);
