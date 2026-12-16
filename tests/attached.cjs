// Real worker / Docker / browser integration. Read the capability only via stdin.
"use strict";
const fs = require("node:fs");
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const link = fs.readFileSync(0, "utf8");
const stage = process.argv[2];
assert(/^http:\/\/127\.0\.0\.1:\d+\/#live=[a-f0-9]{32}$/.test(link));
assert(["open", "restored"].includes(stage));
(async () => {
  const browser = await chromium.launch({channel: "chrome", args: [
    "--disable-background-networking", "--disable-component-update", "--disable-sync"]});
  try {
    const page = await browser.newPage({viewport: {width: 1366, height: 900},
      colorScheme: "light", reducedMotion: "reduce", serviceWorkers: "block"});
    const errors = [];
    page.on("pageerror", () => errors.push("JS error"));
    await page.route("**/*", route => {
      if (new URL(route.request().url()).origin === new URL(link).origin &&
          route.request().method() === "GET") return route.continue();
      errors.push("off-desk request");
      return route.abort();
    });
    await page.goto(link);
    await page.locator("#activity li[data-kind=" + (stage === "open" ? "check" : "restored") + "]")
      .first().waitFor({timeout: 10000});
    assert.equal(await page.innerText("#connection"), "Live");
    assert.equal(await page.innerText("#verdict"), stage === "open" ? "Open" : "All passed");
    assert.equal(await page.locator("#checks tr").count(), stage === "open" ? 1 : 5);
    assert(!(await page.innerText("body")).includes("private-test-note"));
    assert.deepEqual(errors, []);
    await page.screenshot({path: "out/attached-" + stage + ".png", fullPage: true});
    console.log("PASS ", browser.version(), "live", stage);
  } finally { await browser.close(); }
})().catch(err => {
  console.error(String(err.message).replaceAll(link, "[local desk]").replace(/[a-f0-9]{32}/g, "[redacted]"));
  process.exitCode = 1;
});
