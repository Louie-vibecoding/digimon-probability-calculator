import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("desktop preview uses internal scroll panels", async () => {
  const styles = await readFile(new URL("../web/styles.css", import.meta.url), "utf8");

  assert.match(styles, /body\s*{[^}]*overflow:\s*hidden/s);
  assert.match(styles, /\.page-shell\s*{[^}]*height:\s*100vh[^}]*overflow-y:\s*auto/s);
  assert.match(styles, /\.layout\s*{[^}]*height:\s*calc\(100vh - 210px\)/s);
  assert.match(styles, /\.panel\s*{[^}]*overflow-y:\s*auto/s);
  assert.match(styles, /scrollbar-gutter:\s*stable/);
});

test("form controls forward wheel movement to the nearest panel", async () => {
  const app = await readFile(new URL("../web/app.js", import.meta.url), "utf8");

  assert.match(app, /function bindScrollForwarding\(\)/);
  assert.ok(app.includes('closest(".panel")'));
  assert.match(app, /canScrollDown/);
  assert.match(app, /canScrollUp/);
  assert.match(app, /panel\.scrollBy/);
  assert.match(app, /pageShell\.scrollBy/);
});

test("calculator page exposes four OR condition groups", async () => {
  const html = await readFile(new URL("../web/index.html", import.meta.url), "utf8");
  const app = await readFile(new URL("../web/app.js", import.meta.url), "utf8");

  assert.match(html, /条件3/);
  assert.match(html, /条件4/);
  assert.match(html, /id="enable-condition-three"/);
  assert.match(html, /id="enable-condition-four"/);
  assert.match(html, /id="condition-three-grid"/);
  assert.match(html, /id="condition-four-grid"/);
  assert.match(app, /CONDITION_GROUPS/);
  assert.match(app, /condition-three-grid/);
  assert.match(app, /condition-four-grid/);
  assert.match(app, /启用条件4/);
});

test("offline file removes the redundant offline download link", async () => {
  const app = await readFile(new URL("../web/app.js", import.meta.url), "utf8");
  const offlineHtml = await readFile(new URL("../dist/digimon-probability-calculator.html", import.meta.url), "utf8");
  const pagesHtml = await readFile(new URL("../docs/index.html", import.meta.url), "utf8");

  assert.match(app, /function hideRedundantDownloadLink\(\)/);
  assert.match(app, /window\.location\.protocol === "file:"/);
  assert.match(app, /offlineDownloadLink\.remove\(\)/);
  assert.doesNotMatch(app, /offlineDownloadLink\.hidden = true/);
  assert.doesNotMatch(offlineHtml, /下载离线版 HTML/);
  assert.doesNotMatch(offlineHtml, /class="hero-download"/);
  assert.match(pagesHtml, /下载离线版 HTML/);
  assert.match(pagesHtml, /class="hero-download"/);
});
