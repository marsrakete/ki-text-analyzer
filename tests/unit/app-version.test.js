import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("Page heading and tab match the package version", async () => {
  const { version } = JSON.parse(await readFile("package.json", "utf8"));
  const html = await readFile("index.html", "utf8");
  assert.ok(html.includes(`<title>KI-Text-Analyzer – Version ${version}</title>`));
  assert.ok(html.split("</h1>")[1].split("</p>")[0].includes(`Version ${version} ·`));
});
