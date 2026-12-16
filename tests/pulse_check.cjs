// Local Docker lab → authenticated snapshots → Chromium. Never print the local URL.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const link = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#desk=[a-f0-9]{32}$/.test(link));
const address = new URL(link);
const out = process.env.BGC_PULSE_OUTPUT || "out";
let step = "start";
async function exercise(browser) {
  const page = await browser.newPage({viewport: {width: 1440, height: 900}, colorScheme: "light",
    reducedMotion: "reduce", serviceWorkers: "block"});
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", () => errors.push("Page error"));
  page.on("websocket", socket => {
    if (socket.url() !== "ws://" + address.host + "/terminal") errors.push("Unexpected socket");
  });
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = await req.allHeaders();
    if (url.origin === address.origin && !url.search && req.method() === "GET" && !headers.referer &&
        (url.pathname === "/state" || !headers.authorization)) return route.continue();
    errors.push("Unexpected request");
    return route.abort();
  });
  if (process.env.BREAKFIX_AXE === "1") {
    await page.addInitScript({path: require.resolve("axe-core/axe.min.js")});
  }
  async function shot(name) {
    step = "capture " + name;
    await page.evaluate(() => document.fonts.ready);
    await page.mouse.move(0,0);
    await page.evaluate(() => window.scrollTo(0, 0));
    const visible = await page.locator("body").innerText();
    assert(!/[a-f0-9]{32}|upstream=|private-pulse/.test(visible));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id, v.nodes.map(n => n.target)]));
      assert.deepEqual(issues, []);
    }
    await page.screenshot({path: path.join(out, "live-" + name + ".png"), fullPage: true,
      style: "#session { visibility: hidden !important }"});
  }
  const view = key => page.locator('[data-view="' + key + '"]').click();
  const language = key => page.locator('[data-lang="' + key + '"]').click();
  const screen = text => page.waitForFunction(text => {
    const lines = [...document.querySelectorAll(".xterm-rows > div")];
    const visible = lines.map(n => n.innerText.replace(/\s+/g," ").trim()).join("\n").trim();
    return visible.includes(text) && visible.endsWith("bf /work $");
  }, text);
  const enter = async text => {
    await page.locator("#terminal textarea").focus();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  };
  step = "initial state";
  await page.goto(link);
  await screen("");
  assert(!new URL(page.url()).hash);
  await view("topology");
  await page.locator("#pulse-map").waitFor();
  assert.equal(await page.locator(".pulse-branch").count(), 0);
  step = "Bash observations";
  await enter("http 8080/orders");
  await screen("HTTP 502");
  await enter("http 8080/health");
  await screen("HTTP 200");
  await enter("check");
  await screen("0/5 orders verified");
  await page.locator(".pulse-branch .pulse-node").filter({hasText:"/health"}).waitFor();
  await shot("map-en");
  await language("ru");
  await shot("map-ru");
  await view("metrics");
  await page.waitForFunction(() => {
    const rows = [...document.querySelectorAll(".pulse-values dd")].map(n => n.textContent);
    return rows.length === 5 && rows[0] !== "0" && !rows.includes("—") && rows[1].includes("/");
  });
  await shot("metrics-ru");
  await language("en");
  await shot("metrics-en");
  console.log("Measured", await page.locator(".pulse-values dd").allInnerTexts());
  step = "filtered HTTP journal";
  await view("topology");
  await page.locator(".pulse-branch .pulse-node").filter({hasText:"/health"}).first().click();
  const input = page.locator(".pulse-search");
  assert.match(await input.inputValue(), /health/);
  const events = page.locator(".pulse-event");
  assert.match(await events.first().innerText(), /HTTP 200/);
  await events.first().click();
  await input.fill("502");
  assert.match(await events.first().innerText(), /HTTP 502/);
  await events.first().click();
  await input.fill("");
  assert.equal(await page.locator("#pulse-pair .pulse-pin").count(), 2);
  await shot("logs-en");
  await language("ru");
  await shot("logs-ru");
  await page.locator("#theme").click();
  await shot("logs-dark-ru");
  await view("shift");
  await page.locator(".pulse-compare").click();
  const observations = page.locator("#pulse-observations .pulse-event");
  await observations.nth(1).click();
  await observations.nth(2).click();
  const pair = await page.locator(".pulse-observations").innerText();
  assert(/HTTP 502/.test(pair) && /HTTP 200/.test(pair));
  await shot("timeline-ru");
  await view("logs");
  await page.setViewportSize({width:320,height:780});
  await shot("logs-small-ru");
  await page.setViewportSize({width:1366,height:900});
  step = "privacy and exit";
  await enter("http 8080/orders/private-pulse?note=private-pulse");
  await screen("private-pulse");
  await page.waitForFunction(() => document.querySelectorAll("#activity [data-kind=probe]").length >= 3);
  assert(!/private-pulse/.test(await page.locator(".rail").innerText()));
  await enter("exit 0");
  await page.locator("#offline").waitFor();
  await page.locator(".pulse-panel .pulse-caption").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS live service measurements, topology, filters, paired requests, language switch, privacy and disconnect");
}
(async () => {
  const browser = await chromium.launch({channel: "chrome", args: [
    "--disable-background-networking", "--disable-component-update", "--disable-sync"]});
  try { await exercise(browser); }
  finally { await browser.close(); }
})().catch(err => {
  const reason = String(err.message).replaceAll(link, "[local desk]").replace(/[a-f0-9]{32}/gi, "[redacted]");
  console.error(step + " failed: " + reason);
  process.exitCode = 1;
});
