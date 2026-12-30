import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { collectArticle } from "../../scripts/news-tests/chat.js";

for (const fail of [false, true]) {
  test("Parallel collection preserves both attempts, failure=" + fail, async t => {
    const directory = await mkdtemp(join(tmpdir(), "news-"));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const path = join(directory, "article.json");
    const providers = ["gemini", "chatgpt"].map(id => ({
      id, url: id, composer: "input", completion: "done", answer: "text", blockers: "blocked",
    }));
    let active = 0, peak = 0, sent = 0, ticks = 0;
    const context = {
      async newPage() {
        peak = Math.max(peak, ++active);
        let id;
        const element = {
          isVisible: () => true, isEnabled: () => true, count: () => 1,
          innerText: () => id.repeat(30), evaluate: () => false,
          fill() {}, press() {
            sent++;
            if (fail && id === "gemini") throw Error("offline");
          },
        };
        return {
          on() {}, goto(url) { id = url; }, url: () => id,
          isClosed: () => false, close() { active--; }, screenshot() {},
          locator(selector) {
            return { last: () => element,
              all: () => ["input", "done"].includes(selector) ? [element] : [] };
          },
          getByRole: () => ({ all: () => [] }),
          waitForTimeout() { if (++ticks > 10) throw Error("unexpected delay"); },
        };
      },
    };
    const options = { automatic: true, context, path, directory,
      config: { providers, messages: {} }, ask: () => assert.fail("unexpected prompt"),
      record: { id: "sample", source: {name:"test",title:"test"}, prompt:"test", rewrites:[] } };
    assert.equal(await collectArticle(options), true);
    assert.equal(peak, 2);
    assert.equal(active, 0);
    const saved = JSON.parse(await readFile(path, "utf8"));
    assert.equal(saved.rewrites.length, 2);
    for (const attempt of saved.rewrites) {
      assert.ok(attempt.durationMs >= 0);
      if (fail && attempt.provider === "gemini") assert.equal(attempt.error, "offline");
      else assert.equal(attempt.text, attempt.provider.repeat(30));
    }
    assert.equal(ticks, fail ? 2 : 4);
    await collectArticle({...options, record:saved});
    assert.equal(sent, 2);
  });
}
