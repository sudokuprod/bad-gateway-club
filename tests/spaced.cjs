// Reproduce a delayed practice recommendation with real, isolated Bash sessions.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { chromium } = require("playwright");
const url = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#choose=[a-f0-9]{32}$/.test(url));
const host = new URL(url).origin;
const scan = process.env.BREAKFIX_AXE === "1";
const output = process.env.BGC_MODES_OUT;

async function practice(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:940}, reducedMotion:"reduce",
    colorScheme:"light", serviceWorkers:"block"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  page.setDefaultTimeout(18000);
  await page.route("**/*", route => new URL(route.request().url()).origin === host ? route.continue() : route.abort());
  if (scan) await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  const el = q => page.locator(q);
  const click = q => el(q).click();
  async function cmd(text) {
    await el("#terminal textarea").focus();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  async function shell(id) {
    const session = el("#session:visible").filter({hasText:id});
    const error = el("#launch-error:visible");
    await session.or(error).first().waitFor();
    if (await error.isVisible()) {
      const reason = await error.getAttribute("data-reason");
      const known = ["busy","baseline","unavailable","stale","locked","build","catalogue","docker","launch","snapshot","terminal"];
      throw new Error("Cannot switch to " + id + " · " + (known.includes(reason) ? reason : "unknown"));
    }
    await el("#connection.pass").waitFor();
    await page.waitForFunction(() => document.querySelector("#terminal .xterm-rows")?.textContent.includes("/work"));
  }
  async function inspect(label) {
    await page.mouse.move(0,0);
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(errors, []);
    if (scan) {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v => v.id));
      assert.deepEqual(issues, [], label);
    }
    if (output) await page.screenshot({path:path.join(output, "spaced-"+label+".png"),
      style:"#session { visibility:hidden }"});
  }
  async function progress() {
    await el("#verdict.pass").waitFor();
    await click("#clear");
    await page.waitForFunction(() => !/chmod|\.conf|retention/.test(document.querySelector("#terminal .xterm-rows").textContent));
    await click("#all-labs");
    await click("#open-history");
    await click("#open-skills");
    await el("dialog .study-skills").waitFor();
  }
  async function backToCatalogue() {
    await page.keyboard.press("Escape");
    await el("dialog").waitFor({state:"detached"});
    assert(await el("#catalog").isVisible());
  }
  await page.goto(url);
  await el("#begin-lab:enabled").waitFor();
  await click("[data-lang=ru]");
  const fixes = {
    delivery:"sed -i s/dedupe_by=attempt/dedupe_by=id/ delivery.conf && reload delivery",
    rates:"chmod 400 zone.ini",
    stock:"sed -i s/listen=8081/listen=8080/ stock.conf && reload stock"
  };
  for (const [id,fix] of Object.entries(fixes)) {
    const row = el("#lab-rows [data-case="+id+"]");
    await row.click();
    assert.equal(await row.getAttribute("aria-pressed"), "true");
    await click("#begin-lab");
    await shell(id);
    await cmd(fix);
    await progress();
    if (id !== "stock") {
      assert.equal(await el("#spaced-replay").count(), 0);
      await backToCatalogue();
      await click("#open-history");
    }
  }
  await el("#spaced-replay").waitFor();
  await inspect("due");
  await click("#spaced-replay");
  await shell("delivery");
  assert.match(await el("#session").textContent(), /rep-/);
  assert(!await el("#walkthrough").isVisible());
  await cmd("check");
  await el("#verdict.fail").waitFor();
  await inspect("open");
  await cmd(fixes.delivery);
  await page.waitForFunction(() => document.querySelectorAll("#activity [data-kind=check]").length >= 2);
  assert(await el("#verdict.fail").isVisible());
  await cmd("sed -i s/retention=none/retention=memory/ delivery.conf && reload delivery");
  await progress();
  // Stock and the independent delivery replay are two distinct recoveries
  // since rates. That lab now has its own second cause.
  assert(await el("#spaced-replay").isVisible());
  assert.equal(await el("dialog .study-content h3").first().textContent(), "Повтор · Расчёт доставки — 503");
  const topic = el(".study-skills tbody tr").filter({hasText:"Доставка и повторы"});
  assert.deepEqual(await topic.locator("td").allTextContents(), ["1/7","1","1","1"]);
  await inspect("complete");
  await backToCatalogue();
  await page.keyboard.press("Escape");
  await el("#catalog").waitFor({state:"hidden"});
  await cmd("exit");
  await el("#offline").waitFor();
  assert.deepEqual(errors, []);
  console.log("PASS delayed replay after two unrelated recoveries, separate sandbox, first repair rejected, second cause restored, independent score");
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",args:["--disable-sync","--disable-background-networking"]});
  try { await practice(browser); } finally { await browser.close(); }
})().catch(err => {
  console.error(String(err.stack).replaceAll(url,"[private]").replace(/[a-f0-9]{32}/gi,"[redacted]"));
  process.exitCode = 1;
});
