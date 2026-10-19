import { JSDOM } from "jsdom";
import { createHash, randomInt } from "node:crypto";

/** Normalize article text without preserving decorative HTML.
 * @param {string} text Raw text.
 * @returns {string} Normalized readable text. */
export function normalizeText(text) {
  return text
    .replace(/\r/g, "")
    .replace(/[\t \u00a0]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Validate a public source URL against its configured publisher hosts.
 * @param {string} input URL to validate.
 * @param {string[]} hosts Allowed publisher hosts.
 * @returns {string} Canonical HTTPS URL without fragment. */
export function sourceUrl(input, hosts) {
  const url = new URL(input);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !hosts.includes(url.hostname)
  ) {
    throw new Error("Quelle außerhalb der erlaubten Nachrichtenseite.");
  }
  url.hash = "";
  return url.href;
}

/** Extract dated RSS items, excluding other publishers and old or future entries.
 * @param {string} xml RSS document.
 * @param {object} source Publisher configuration.
 * @param {number} maxAgeDays Maximum publication age.
 * @param {number} now Current timestamp, injectable for reproducibility.
 * @returns {object[]} Eligible article metadata without article bodies. */
export function parseFeed(xml, source, maxAgeDays, now = Date.now()) {
  const dom = new JSDOM(xml, { contentType: "application/xml" });
  try {
    const items = [];
    const seen = new Set();
    for (const item of dom.window.document.querySelectorAll("item")) {
      const title = item.querySelector("title")?.textContent.trim();
      const link = item.querySelector("link")?.textContent.trim();
      const date = item.querySelector("pubDate")?.textContent;
      const published = Date.parse(date);
      if (
        !title ||
        !link ||
        !Number.isFinite(published) ||
        published > now + 3600000 ||
        now - published > maxAgeDays * 86400000
      ) {
        continue;
      }
      try {
        const url = sourceUrl(link, source.hosts);
        if (seen.has(url)) {
          continue;
        }
        seen.add(url);
        items.push({
          source: source.id,
          title,
          url,
          publishedAt: new Date(published).toISOString(),
        });
      } catch {
        continue;
      }
    }
    return items;
  } finally {
    dom.window.close();
  }
}

/** Shuffle a copied list uniformly using crypto randomness or an injected test source.
 * @param {object[]} items Eligible items.
 * @param {Function} choose Random integer generator with exclusive upper bound.
 * @returns {object[]} Randomized copy; source list is unchanged. */
export function shuffle(items, choose = randomInt) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const target = choose(index + 1);
    [result[index], result[target]] = [result[target], result[index]];
  }
  return result;
}

/** Recursively collect JSON-LD nodes, retaining access declarations before extraction.
 * @param {*} value Parsed JSON-LD value.
 * @returns {object[]} Flat metadata objects. */
function metadataNodes(value) {
  const nodes = [];
  if (value && typeof value === "object") {
    if (!Array.isArray(value)) {
      nodes.push(value);
    }
    for (const child of Object.values(value)) {
      nodes.push(...metadataNodes(child));
    }
  }
  return nodes;
}

/** Extract a public article, rejecting marked paywalls instead of using hidden premium text.
 * @param {string} html Publicly retrieved HTML.
 * @param {object} config Minimum and maximum word counts.
 * @returns {object} Source text, length and extraction method. */
export function extractArticle(html, config) {
  const dom = new JSDOM(html);
  try {
    const document = dom.window.document;
    const nodes = [];
    for (const script of document.querySelectorAll(
      'script[type="application/ld+json"]',
    )) {
      try {
        nodes.push(...metadataNodes(JSON.parse(script.textContent)));
      } catch {
        continue;
      }
    }
    for (const node of nodes) {
      if (
        node.isAccessibleForFree === false ||
        node.isAccessibleForFree === "false"
      ) {
        throw new Error("Als kostenpflichtig markiert; übersprungen.");
      }
    }
    if (
      document.querySelector(
        '[data-paywall], .paywall, #paywall, [class*="paywall-content"]',
      )
    ) {
      throw new Error("Zugangsschranke erkannt; übersprungen.");
    }
    let text = "";
    let method = "article-paragraphs";
    for (const node of nodes) {
      if (
        typeof node.articleBody === "string" &&
        node.articleBody.length > text.length
      ) {
        text = node.articleBody;
        method = "public-jsonld-articleBody";
      }
    }
    if (!text) {
      const article = document.querySelector(
        'article [itemprop="articleBody"], [itemprop="articleBody"], article',
      );
      if (!article) {
        throw new Error("Kein eindeutig abgegrenzter Artikeltext.");
      }
      for (const unwanted of article.querySelectorAll(
        'script, style, nav, aside, footer, [hidden], [aria-hidden="true"]',
      )) {
        unwanted.remove();
      }
      const paragraphs = [];
      for (const paragraph of article.querySelectorAll("p")) {
        const value = normalizeText(paragraph.textContent);
        if (value.length >= 40 && !paragraphs.includes(value)) {
          paragraphs.push(value);
        }
      }
      text = paragraphs.join("\n\n");
    }
    text = normalizeText(text);
    const wordCount = text.split(/\s+/u).filter(Boolean).length;
    if (wordCount < config.minWords || wordCount > config.maxWords) {
      throw new Error(
        "Artikel außerhalb der konfigurierten Textlänge: " +
          wordCount +
          " Wörter.",
      );
    }
    return { text, wordCount, extraction: method };
  } finally {
    dom.window.close();
  }
}

/** Retrieve public text with explicit redirects, limits and a publisher allowlist.
 * @param {string} url Initial URL.
 * @param {string[]} hosts Allowed initial and redirect hosts.
 * @returns {Promise<string>} UTF-8 document, at most five MB. */
export async function fetchText(url, hosts) {
  let current = sourceUrl(url, hosts);
  for (let step = 0; step < 5; step++) {
    const response = await fetch(current, {
      redirect: "manual",
      signal: AbortSignal.timeout(25000),
      headers: {
        "User-Agent": "KI-Text-Analyzer-Testsammlung/1.0",
        Accept: "application/rss+xml, application/xml, text/html",
      },
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) {
        throw new Error("Weiterleitung ohne Ziel.");
      }
      current = sourceUrl(new URL(location, current).href, hosts);
      continue;
    }
    if (!response.ok) {
      throw new Error("HTTP " + response.status);
    }
    let size = 0;
    const chunks = [];
    for await (const chunk of response.body) {
      size += chunk.length;
      if (size > 5000000) {
        throw new Error("Dokument zu groß.");
      }
      chunks.push(chunk);
    }
    return Buffer.concat(chunks).toString("utf8");
  }
  throw new Error("Zu viele Weiterleitungen.");
}

/** Create a stable article identifier for resume and pairing.
 * @param {string} url Canonical source URL.
 * @returns {string} SHA-256 identifier. */
export function articleId(url) {
  return createHash("sha256").update(url).digest("hex");
}
