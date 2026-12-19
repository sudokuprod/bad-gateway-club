// Optional acceptance with an existing Playwright, Chrome and axe-core installation.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

const root = path.dirname(__dirname);
const out = path.join(root, "out", "webtest");
const local = pathToFileURL(path.join(root, "web/index.html")).href;
const source = process.argv[2] || local;
if (source !== local) assert.match(source, /^http:\/\/127\.0\.0\.1:\d+\/$/);
fs.mkdirSync(out, {recursive: true});
const errors = [];

async function controls(page) {
  const click = selector => page.locator(selector).click();
  const text = selector => page.locator(selector).textContent();
  const fit = async () => assert(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth),
    "Horizontal overflow at " + page.viewportSize().width);
  async function shot(key) {
    await fit();
    await page.mouse.move(0,0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({path: path.join(out, key + ".png"), fullPage: true});
  }
  async function audit(key) {
    const findings = await page.evaluate(async () => (await axe.run()).violations.map(v =>
      [v.id, v.nodes.map(n => [n.target, n.failureSummary])]));
    console.log("axe " + key, JSON.stringify(findings));
    assert.deepEqual(findings, []);
  }
  await page.addInitScript({path: require.resolve("axe-core/axe.min.js")});
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {value: {writeText: async value => {window.copied = value;}}});
  });
  return {click, text, fit, shot, audit};
}

async function run(browser) {
  const page = await browser.newPage({viewport: {width: 1366, height: 900}, colorScheme: "light",
    bypassCSP: false, reducedMotion: "reduce"});
  page.setDefaultTimeout(3800);
  page.on("pageerror", e => errors.push(e.message));
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url.startsWith("file:") || url.startsWith(source)) return route.continue();
    errors.push("Off-desk request");
    return route.abort();
  });
  const {click, text, fit, shot, audit} = await controls(page);
  await page.goto(source);
  await page.locator("#practice").waitFor();
  assert.match(await text("#output"), /HTTP 502/);
  assert(!/archive.local|orders.local|9210|9120|upstream=/.test(await page.locator("body").innerText()));
  await shot("demo");
  await audit("start");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert(await page.locator("#title").evaluate(el => el === document.activeElement));
  const rawOutput = await text("#output");
  await click("[data-lang=ru]");
  assert.equal(await page.locator("html").getAttribute("lang"), "ru");
  assert.match(await text("#title"), /Оформление заказа/);
  assert.equal(await text("#output"), rawOutput);
  assert(await page.evaluate(() => Object.keys(INCIDENTS).length === Object.keys(RU_CASES).length &&
    Object.entries(INCIDENTS).every(([id, ticket]) => {
      const localized = RU_CASES[id];
      return localized.probe === ticket.probe && localized.hints.length === ticket.hints.length &&
        [ticket.title, ticket.impact, ticket.goal, ticket.review, ...ticket.hints].every(s => /[а-яё]/i.test(ui.t(s))) &&
        SAMPLES[id].every(report => report.checks.every(check => /[а-яё]/i.test(ruEvidence(check.name))));
    })));
  await click("[data-lang=en]");
  assert.equal(await text("#output"), rawOutput);
  await click("#compare-response");
  assert.match(await text("#output"), /HTTP 200/);
  assert.match(await text("#compare-result"), /orders 502.*health 200/);
  await click("#compare-response");
  assert.match(await text("#output"), /ConnectionRefusedError|RemoteDisconnected/);
  await click("#theme");
  await click("[data-key=log]");
  await shot("night");
  const original = await text("#output");
  for (const key of ["health","listeners","direct","config","request"]) {
    await click("[data-key=" + key + "]");
    await fit();
  }
  assert.equal(await page.locator(".map").evaluate(el => el.getAnimations({subtree:true}).length), 0);
  await click("#clue");
  await click("#fix");
  await audit("decision");
  await click("#back-probes");
  await click("#fix");
  async function prove(refused) {
    const right = refused ? 0 : 1;
    if (await page.locator("#demo-question").isVisible()) {
      await click("#demo-question [data-option='" + (1-right) + "']");
      assert(await page.locator("#repairs").isHidden());
      await click("#demo-question [data-option='" + right + "']");
    }
  }
  await prove(original.includes("ConnectionRefusedError"));
  await click("#repairs button:last-child");
  assert.match(await text("#output"), /HTTP 502/);
  assert.match(await text("#actions"), /Still failing/);
  await click("#theme");
  for (let n = 0; n < 2; n++) {
    await click("[data-key=log]");
    const log = await text("#output");
    const refused = log.includes("ConnectionRefusedError");
    assert.equal(refused === original.includes("ConnectionRefusedError"), n === 0);
    await click("#fix");
    await prove(refused);
    await click("#repairs button:nth-child(" + (refused ? 2 : 1) + ")");
    assert.match(await text("#output"), /HTTP 502/);
    await click("#fix");
    await click("#repairs button:nth-child(" + (refused ? 1 : 2) + ")");
    assert.match(await text("#output"), /HTTP 201[\s\S]+HTTP 200/);
    assert.match(await text("#actions"), /5\/5/);
    assert.match(await text("#title"), /restored/);
    if (!n) {
      await shot("recovered");
      await audit("recovered");
      await click("#retry");
      assert.equal(await page.locator("#actions li").count(), 1);
    }
  }
  await click("#retry");
  await click("#lab-mode");
  assert.equal(await text("#start"), "./bgc start checkout");
  await click("[data-copy=guided-launch]");
  assert.equal(await page.evaluate(() => copied), "./bgc --web");
  assert.equal(await page.locator("#reader-criteria [data-outcome]").count(), 0);
  assert.match(await text("#reader-criteria"), /Not run/);
  await click("#with-web");
  await click("[data-copy=start]");
  assert.equal(await page.evaluate(() => copied), "./bgc start checkout --web");
  await shot("lab");
  await audit("lab");
  await click("#setup summary");
  await click("[data-copy=install]");
  assert.match(await page.evaluate(() => window.copied), /docker pull python:.*sha256:/);
  await click("#setup summary");
  await click("#hint");
  await click("#more");
  assert.equal(await page.locator("#hints li").count(), 2);
  await click("#hint");
  assert.equal(await page.locator("#checks tr").count(), 1);
  await click("#evidence");
  assert.match(await text("#checks"), /Saved route/);
  await click("[data-phase='1']");
  assert.equal(await text("#title"), "Checkout restored");
  assert.equal(await page.locator('#reader-criteria [data-outcome="pass"]').count(), 3);
  assert.match(await page.title(), /^Checkout restored/);
  await click("#history summary");
  assert.match(await text("#events-list"), /Cold start passed/);
  await shot("report");
  await audit("report");
  await page.locator("[data-id=rates]").focus();
  await page.keyboard.press("End");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), "returns");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.id), "rates");
  await page.fill("#reader-query", "unmatched-404");
  assert(await page.locator("#reader-empty").isVisible());
  await page.fill("#reader-query", "evals");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.locator("#quality-trial").waitFor();
  await click("#split-results");
  assert((await text(".quality-rows")).includes("RU6/10"));
  await click("#ship");
  assert.match(await text("#quality-verdict"), /Check the threshold/);
  await click("#hold");
  assert.match(await text("#quality-verdict"), /Correct/);
  await click("#swap-trial");
  await click("#split-results");
  await click("#ship");
  assert.match(await text("#quality-verdict"), /Correct/);
  await click("[data-lang=ru]");
  assert.match(await text("#quality-verdict"), /Верно/);
  await audit("quality");
  await shot("quality-ru");
  await click("[data-lang=en]");
  await page.fill("#reader-query", "");
  const cases = await page.evaluate(() => Object.keys(INCIDENTS).filter(id => id !== "checkout"));
  assert.deepEqual(cases.sort(), [
    "oom","readonly","slo","tfplan","artifact","backup","pipeline","regression","slowquery","starvation","zombies",
    "alerts","backlog","billing","blindspot","canary","clients","copilot","coupon","cutover","delivery","deploy","digest","drain",
    "evals","events","flush","inference","latency","ledger","modelgate","papers","prices","probes","profile","queue","rates",
    "receipt","report","retries","returns","rollback","rollout","space","stock","storage","storefront","uploads","writers"
  ].sort());
  for (const caseId of cases) {
    await click("[data-id=" + caseId + "]");
    assert.equal(await text("#start"), "./bgc start " + caseId + " --web");
    assert.equal(await page.locator("#reader-criteria li").count(), 3);
    assert.equal(await text("#full-goal p"), await page.evaluate(id => INCIDENTS[id].goal, caseId));
    assert.equal(await page.locator("#checks tr").count(), 1);
    assert(await page.locator("[data-id=" + caseId + "] svg").evaluate(el => el.getBBox().width > 0));
    await click("[data-phase='1']");
    assert.equal(await page.locator("#reader-criteria [data-outcome=pass]").count(),3,caseId);
    assert(await page.locator("#comparison").isVisible());
    assert.match(await text("#title"), /restored/);
    await click("[data-phase='0']");
    await fit();
  }
  await click("[data-id=checkout]");
  const input = page.locator("#file");
  const send = value => input.setInputFiles({name: "test.json", mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(value))});
  const sample = await page.evaluate(() => SAMPLES.checkout[0]);
  const report = {...sample, session:"night", notes: "<img src=x> synthetic", logs:"some-log".repeat(900)};
  await send(report);
  await page.waitForFunction(() => document.querySelector("#source").textContent.includes("night"));
  assert(!await page.locator("#review").isVisible());
  assert.equal(await text("#review p"), "");
  await click("#reset");
  await send({...report, timeline:[{kind:"check",at:"bad",text:"invalid"}]});
  await page.locator("#error").waitFor();
  await send({...report, ...await page.evaluate(() => SAMPLES.checkout[1])});
  await page.locator("#reset").waitFor();
  assert.equal(await text("#title"), "Checkout restored");
  await send({...report, checks: [{...report.checks[0], detail:"HTTP 200", ok:true}, ...report.checks.slice(1)],
    timeline:[{kind:"error", at:sample.checkedAt, text:"Automatic check unavailable"}]});
  await page.getByRole("heading", {name: "Checkout still open"}).waitFor();
  assert.match(await text("#checks"), /Requirement unmet/);
  assert.match(await text("#events-list"), /Check unavailable/);
  await send(report);
  await page.getByRole("heading", {name: "Checkout returns 502"}).waitFor();
  assert.equal(await page.locator("#checks tr").count(), 1);
  await click("#record details:has(#notes) summary");
  assert.equal(await page.locator("#notes img").count(), 0);
  await click("#record details:has(#logs) summary");
  await click("[aria-controls=logs]");
  await fit();
  await send({...report, notes:"", timeline:undefined});
  await page.locator("#history").waitFor({state:"hidden"});
  await click("#reset");
  await click("#demo-mode");
  for (const width of [1050, 820, 390, 320]) {
    await page.setViewportSize({width, height:844});
    await fit();
    if(width === 390) await shot("mobile");
    await click("[data-key=config]");
    await fit();
    await click("#fix");
    await fit();
    await click("#back-probes");
    await click("[data-key=request]");
    await click("#lab-mode");
    await fit();
    await click("#demo-mode");
    if (width <= 390) {
      await click("#menu summary");
      await fit();
      await page.keyboard.press("Escape");
      assert(!await page.locator("#incidents").isVisible());
      await click("#menu summary");
      await click("[data-id=uploads]");
      await click("#hint");
      await fit();
      assert.match(await text("#probe"), /cat sample.json/);
      assert(!await page.locator("#incidents").isVisible());
      await click("#menu summary");
      await click("[data-id=checkout]");
    }
  }
  await page.evaluate(() => {document.documentElement.style.fontSize = "125%";});
  await fit();
  await audit("small");
  await page.goto(local);
  assert(await page.locator("#practice").isVisible());
  if(source !== local) {
    for(const url of ["web/", "lab/service.py", "docs/DESIGN.md", "data.js?key=1"])
      assert.equal((await page.request.get(source+url)).status(),404);
    assert.equal((await page.request.post(source)).status(),501);
  }
  assert.deepEqual(errors,[]);
  console.log("PASS 50 cases, replay branches, recovery, hints, keyboard, imports, 320–1366, large text, file access");
  await page.close();
}

(async () => {
  const browser = await chromium.launch({channel: "chrome", args: ["--disable-background-networking","--disable-component-update"]});
  console.log("Chrome", browser.version());
  try {
    await run(browser);
    await require("./live-browser.cjs")(browser, controls);
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
