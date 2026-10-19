import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as source from "../../scripts/news-tests/source.js";
import * as store from "../../scripts/news-tests/store.js";
import * as chat from "../../scripts/news-tests/chat.js";
import * as evaluation from "../../scripts/news-tests/evaluate.js";
import { analyze } from "../../src/analysis/analyze.js";

test("news workflow modules expose explicit contracts", () => {
  assert.deepEqual(
    Object.keys(source).sort(),
    [
      "articleId",
      "extractArticle",
      "fetchText",
      "normalizeText",
      "parseFeed",
      "shuffle",
      "sourceUrl",
    ].sort(),
  );
  assert.deepEqual(
    Object.keys(store).sort(),
    ["openRun", "saveJson", "statisticalResult", "validateRecord"].sort(),
  );
  assert.deepEqual(
    Object.keys(chat).sort(),
    ["composerFor", "observedModel", "rewriteArticle", "waitForAnswer"].sort(),
  );
  assert.deepEqual(Object.keys(evaluation), ["createEvaluator"]);
});

test("RSS selection rejects missing dates, old entries, duplicates and outside hosts", () => {
  const xml = `<rss><channel>
    <item><title>Neu &amp; aktuell</title><link>https://www.spiegel.de/a#rss</link><pubDate>Wed, 14 Oct 2026 10:00:00 GMT</pubDate></item>
    <item><title>Doppelt</title><link>https://www.spiegel.de/a</link><pubDate>Wed, 14 Oct 2026 10:00:00 GMT</pubDate></item>
    <item><title>Alt</title><link>https://www.spiegel.de/b</link><pubDate>Wed, 01 Oct 2025 10:00:00 GMT</pubDate></item>
    <item><title>Fremd</title><link>https://example.com/c</link><pubDate>Wed, 14 Oct 2026 10:00:00 GMT</pubDate></item>
    <item><title>Undatiert</title><link>https://www.spiegel.de/d</link></item>
  </channel></rss>`;
  const config = { id: "spiegel", hosts: ["www.spiegel.de"] };
  const result = source.parseFeed(
    xml,
    config,
    7,
    Date.parse("2026-10-14T12:00:00Z"),
  );
  assert.equal(result.length, 1);
  assert.equal(result[0].title, "Neu & aktuell");
  assert.equal(result[0].url, "https://www.spiegel.de/a");
  assert.deepEqual(source.parseFeed("<rss><channel/></rss>", config, 7), []);
  assert.throws(() => source.parseFeed("not XML", config, 7));
});

test("source URL validation does not permit credentials, alternate schemes, ports or similar hosts", () => {
  const hosts = ["www.spiegel.de"];
  assert.equal(
    source.sourceUrl("https://www.spiegel.de/a#ref", hosts),
    "https://www.spiegel.de/a",
  );
  for (const url of [
    "http://www.spiegel.de/a",
    "https://www.spiegel.de.evil.example/a",
    "https://user:pass@www.spiegel.de/a",
    "https://www.spiegel.de:9000/a",
    "file:///test",
    "bad",
  ]) {
    assert.throws(() => source.sourceUrl(url, hosts));
  }
});

test("article extraction preserves Unicode and rejects paywalls, missing bodies and unsuitable lengths", () => {
  const limits = { minWords: 2, maxWords: 100 };
  const html =
    '<script type="application/ld+json">{"@type":"NewsArticle","isAccessibleForFree":true,"articleBody":"Köln begrüßt neue Gäste. Ein Bericht über Veränderungen."}</script>';
  const result = source.extractArticle(html, limits);
  assert.match(result.text, /Köln begrüßt/);
  assert.equal(result.extraction, "public-jsonld-articleBody");
  assert.throws(() =>
    source.extractArticle(
      html.replace('"isAccessibleForFree":true', '"isAccessibleForFree":false'),
      limits,
    ),
  );
  assert.throws(() =>
    source.extractArticle(html + '<div class="paywall"></div>', limits),
  );
  assert.throws(() =>
    source.extractArticle(
      "<nav><p>Navigation mit genug Inhalt.</p></nav>",
      limits,
    ),
  );
  assert.throws(() =>
    source.extractArticle(html, { minWords: 100, maxWords: 200 }),
  );
  assert.throws(() =>
    source.extractArticle(html, { minWords: 1, maxWords: 2 }),
  );
  const paragraphs = source.extractArticle(
    "<article><nav><p>Diese lange Navigation muss vollständig entfernt werden.</p></nav><p>Ein öffentlicher Artikel enthält mehr als vierzig Zeichen.</p><p>Ein zweiter Absatz liefert weitere lesbare Informationen.</p></article>",
    limits,
  );
  assert.doesNotMatch(paragraphs.text, /Navigation/);
  assert.match(paragraphs.text, /zweiter Absatz/);
});

test("sampling and identifiers are stable, immutable and boundary-safe", () => {
  const items = [1, 2, 3];
  assert.deepEqual(
    source.shuffle(items, () => 0),
    [2, 3, 1],
  );
  assert.deepEqual(items, [1, 2, 3]);
  assert.deepEqual(source.shuffle([]), []);
  assert.throws(() => source.shuffle(null));
  assert.match(source.articleId("https://example.com/a"), /^[a-f0-9]{64}$/);
  assert.equal(source.articleId("same"), source.articleId("same"));
  assert.notEqual(source.articleId("one"), source.articleId("two"));
});

test("private manifests resume their exact configuration and atomic writes retain valid JSON", async () => {
  const directory = await mkdtemp(join(tmpdir(), "news-tests-"));
  try {
    const config = { prompt: "original", sources: [] };
    const run = await store.openRun(directory, config);
    assert.equal(run.articles.length, 0);
    const resumed = await store.openRun(directory, { prompt: "changed" });
    assert.deepEqual(resumed.config, config);
    await store.saveJson(join(directory, "run.json"), {
      ...run,
      articles: [{ id: "test" }],
    });
    assert.equal(
      JSON.parse(await readFile(join(directory, "run.json"), "utf8")).articles
        .length,
      1,
    );
  } finally {
    await rm(directory, { recursive: true });
  }
});

test("accepted answers require text and provenance; manual imports retain unknown generation dates", () => {
  const base = {
    schemaVersion: 1,
    id: "a".repeat(64),
    original: { text: "Originaltext" },
    rewrites: [],
  };
  assert.equal(store.validateRecord(base), base);
  const pending = {
    provider: "gemini",
    status: "unreviewed",
    text: "Ungeprüfte Antwort",
    model: { exactVersion: null },
    generatedAt: "2026-10-14",
  };
  assert.equal(
    store.validateRecord({ ...base, rewrites: [pending] }).rewrites[0].status,
    "unreviewed",
  );
  assert.throws(() =>
    store.validateRecord({ ...base, rewrites: [{ ...pending, text: "" }] }),
  );
  assert.throws(() => store.validateRecord({ ...base, id: "../outside" }));
  assert.throws(() =>
    store.validateRecord({ ...base, original: { text: " " } }),
  );
  const answer = {
    provider: "gemini",
    status: "accepted",
    text: "Antwort",
    model: { exactVersion: null },
    generatedAt: "2026-10-14",
  };
  assert.equal(
    store.validateRecord({ ...base, rewrites: [answer] }).rewrites.length,
    1,
  );
  assert.throws(() =>
    store.validateRecord({ ...base, rewrites: [{ ...answer, text: "" }] }),
  );
  assert.throws(() =>
    store.validateRecord({
      ...base,
      rewrites: [{ ...answer, provider: "unknown" }],
    }),
  );
  assert.equal(
    store.validateRecord({
      ...base,
      rewrites: [{ ...answer, generatedAt: null, importedAt: "2026-10-14" }],
    }).rewrites[0].generatedAt,
    null,
  );
  const text =
    "Dies ist ein Originaltext mit mehreren Sätzen. Seine Analyse muss exakt zum Punktwert unserer Anwendung passen.";
  assert.equal(store.statisticalResult(text).score, analyze(text).score);
  assert.throws(() => store.statisticalResult(null));
});
