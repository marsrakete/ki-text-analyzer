import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { chromium } from "@playwright/test";
import {
  composerFor,
  observedModel,
  rewriteArticle,
  waitForAnswer,
} from "../../scripts/news-tests/chat.js";

test(
  "visible chat adapters capture paired answers and provenance without resending completed attempts",
  { timeout: 60000 },
  async () => {
    const config = JSON.parse(
      await readFile("config/news-tests.config.json", "utf8"),
    );
    const html = await readFile("tests/fixtures/news-chat.html", "utf8");
    const directory = await mkdtemp(join(tmpdir(), "news-chat-"));
    const browser = await chromium.launch({
      channel: "msedge",
      headless: true,
    });
    const errors = [];
    try {
      const context = await browser.newContext();
      await context.route("https://chat-fixture.example/**", (route) =>
        route.fulfill({ contentType: "text/html", body: html }),
      );
      context.on("page", (page) =>
        page.on("pageerror", (error) => errors.push(error.message)),
      );
      const record = {
        id: "b".repeat(64),
        source: { name: "Testquelle", title: "Lokaler Test" },
        prompt: "Lokale Testeingabe",
        rewrites: [],
      };
      const path = join(directory, "article.json");
      config.providers = config.providers.map((provider) => ({
        ...provider,
        url: "https://chat-fixture.example/" + provider.id,
      }));
      let confirmations = 0;
      const ask = async () => {
        confirmations++;
        return "";
      };
      assert.equal(
        await rewriteArticle({ context, config, record, path, directory, ask }),
        true,
      );
      assert.equal(record.rewrites.length, 2);
      assert.equal(confirmations, 4);
      for (const answer of record.rewrites) {
        assert.equal(answer.status, "accepted");
        assert.match(answer.text, /ausschließlich lokal/);
        assert.doesNotMatch(answer.text, /ChatGPT:|Antwort kopieren/);
        assert.equal(answer.model.versionVerified, false);
        assert.equal(answer.model.exactVersion, null);
        assert.match(answer.model.visibleLabel, /Testmodell/);
        assert.equal(answer.completionVerifiedByOperator, true);
        assert.ok(answer.submittedAt);
        assert.ok(answer.generatedAt);
        assert.ok(
          (await readFile(join(directory, answer.screenshot))).length > 100,
        );
      }
      assert.equal(
        await rewriteArticle({ context, config, record, path, directory, ask }),
        true,
      );
      assert.equal(confirmations, 4);
      record.rewrites[0].status = "failed";
      assert.equal(
        await rewriteArticle({ context, config, record, path, directory, ask }),
        true,
      );
      assert.equal(
        confirmations,
        4,
        "Dispatched failures must not be automatically retried",
      );
      const page = await context.newPage();
      await page.goto("https://chat-fixture.example/empty");
      assert.equal(
        (await observedModel(page, { modelLabel: "#absent" }, "unknown"))
          .visibleLabel,
        "unknown",
      );
      await assert.rejects(composerFor(page, "#absent"), /Eingabefeld/);
      await assert.rejects(
        waitForAnswer(page, "#absent", 1),
        /nicht eindeutig/,
      );
      const chatConfig = config.providers.find(
        (provider) => provider.id === "chatgpt",
      );
      await page
        .locator("#mobile-composer-prompt")
        .fill("Nur ein lokaler Layouttest");
      await page.locator("#mobile-composer-prompt").press("Enter");
      const response = page.locator(chatConfig.answer).last();
      assert.equal(await response.count(), 1);
      await response.evaluate((element) =>
        element
          .closest('[data-message-role="assistant"]')
          .removeAttribute("data-message-complete"),
      );
      await assert.rejects(
        waitForAnswer(page, chatConfig.answer, 1),
        /nicht eindeutig/,
      );
      await response.evaluate((element) => {
        const turn = element.closest('[data-message-role="assistant"]');
        turn.setAttribute("data-message-author-role", "assistant");
        turn.removeAttribute("data-message-role");
        element.removeAttribute("data-assistant-markdown-root");
        element.classList.add("markdown");
      });
      assert.equal(
        await page.locator(chatConfig.answer).count(),
        1,
        "Legacy layout remains readable",
      );
      const stopped = { ...record, rewrites: [] };
      assert.equal(
        await rewriteArticle({
          context,
          config,
          record: stopped,
          path,
          directory,
          ask: async () => "q",
        }),
        false,
      );
      assert.equal(stopped.rewrites.length, 0);
      assert.deepEqual(errors, []);
      assert.equal(context.pages().length, 1);
    } finally {
      await browser.close();
      await rm(directory, { recursive: true });
    }
  },
);

test(
  "automatic mode captures both complete answers without prompts, preserves review status and pauses for blockers",
  { timeout: 60000 },
  async () => {
    const config = JSON.parse(
      await readFile("config/news-tests.config.json", "utf8"),
    );
    const html = await readFile("tests/fixtures/news-chat.html", "utf8");
    const directory = await mkdtemp(join(tmpdir(), "news-auto-"));
    const browser = await chromium.launch({
      channel: "msedge",
      headless: true,
    });
    const errors = [];
    try {
      const context = await browser.newContext();
      await context.route("https://auto-fixture.example/**", (route) => {
        let body = html;
        if (route.request().url().endsWith("/chatgpt")) {
          body = html.replace(
            "<body>",
            '<body><div id="cookie-consent"><button data-test-reject>Reject non-essential</button></div>',
          );
        }
        return route.fulfill({ contentType: "text/html", body });
      });
      context.on("page", (page) =>
        page.on("pageerror", (error) => errors.push(error.message)),
      );
      config.providers = config.providers.map((provider) => ({
        ...provider,
        url: "https://auto-fixture.example/" + provider.id,
      }));
      const record = {
        id: "c".repeat(64),
        source: { name: "Automatiktest", title: "Lokale Testeingabe" },
        prompt: "Kein externer Anbieter",
        rewrites: [],
      };
      let prompts = 0;
      const ask = async () => {
        prompts++;
        return "q";
      };
      const options = {
        context,
        config,
        record,
        path: join(directory, "automatic.json"),
        directory,
        ask,
        automatic: true,
      };
      assert.equal(await rewriteArticle(options), true);
      assert.equal(prompts, 0);
      assert.equal(record.rewrites.length, 2);
      for (const answer of record.rewrites) {
        assert.equal(answer.status, "unreviewed");
        assert.equal(answer.reviewRequired, true);
        assert.equal(answer.completionVerifiedByOperator, false);
        assert.equal(answer.completionVerifiedBySignal, true);
        assert.match(answer.text, /ausschließlich lokal/);
        assert.doesNotMatch(answer.text, /Kopieren/);
      }
      assert.equal(await rewriteArticle(options), true);
      assert.equal(prompts, 0);
      await context.route("https://auto-fixture.example/blocked", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: html.replace(
            "<body>",
            "<body><dialog open>Zugangshürde</dialog>",
          ),
        }),
      );
      const blockedConfig = {
        ...config,
        providers: [
          {
            ...config.providers[0],
            url: "https://auto-fixture.example/blocked",
          },
        ],
      };
      const blocked = { ...record, rewrites: [] };
      assert.equal(
        await rewriteArticle({
          ...options,
          config: blockedConfig,
          record: blocked,
        }),
        false,
      );
      assert.equal(prompts, 1);
      assert.equal(blocked.rewrites.length, 0);
      const page = await context.newPage();
      await page.goto("https://auto-fixture.example/empty");
      await page.locator("#mobile-composer-prompt").press("Enter");
      await assert.rejects(
        waitForAnswer(
          page,
          config.providers[1].answer,
          1,
          "#missing-completion",
        ),
        /nicht eindeutig/,
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      await rm(directory, { recursive: true });
    }
  },
);
