// Launch two real labs through the catalogue, using a fresh browser profile.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {chromium} = require("playwright");
const link = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#choose=[a-f0-9]{32}$/.test(link));
const address = new URL(link);
const desktop = {width: 1440, height: 940};
const cyrillic = /[а-яё]/i;
let step = "opening the catalogue";

async function exercise(browser) {
  // A Russian browser must still see English until the learner selects RU.
  const page = await browser.newPage({viewport: desktop, locale: "ru-RU", colorScheme: "light",
    reducedMotion: "reduce", serviceWorkers: "block"});
  page.setDefaultTimeout(20000);
  const errors = [];
  let sockets = 0;
  page.on("pageerror", () => errors.push("Page error"));
  page.on("websocket", socket => {
    sockets++;
    const url = new URL(socket.url());
    if (url.protocol !== "ws:" || url.host !== address.host || url.search ||
        !["/choose", "/terminal"].includes(url.pathname)) errors.push("Unexpected socket");
  });
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = await req.allHeaders();
    if (url.origin === address.origin && !url.search && req.method() === "GET" && !headers.referer &&
        (!headers.authorization || ["/state", "/library"].includes(url.pathname))) return route.continue();
    errors.push("Unexpected request");
    return route.abort();
  });
  if (process.env.BREAKFIX_AXE === "1") {
    await page.addInitScript({path: require.resolve("axe-core/axe.min.js")});
  }

  async function shot(name) {
    step = "capturing " + name;
    await page.mouse.move(0, 0);
    await page.evaluate(() => window.scrollTo(0, 0));
    assert(await page.evaluate(() =>
      document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth));
    assert(!/[a-f0-9]{32}/i.test(await page.locator("body").innerText()));
    await page.screenshot({path: "out/choose-" + name + ".png", fullPage: name !== "mobile"});
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id, v.nodes.map(n => n.target)]));
      console.log("axe " + name, JSON.stringify(issues));
      assert.deepEqual(issues, []);
    }
  }

  const item = id => page.locator("#catalog [data-case=" + id + "]");
  const language = lang => page.locator("#language [data-lang=" + lang + "]");
  const input = page.locator("#terminal .xterm textarea");
  const insert = page.locator("#step-command");
  const catalog = page.locator("#catalog");
  async function setLanguage(lang) {
    step = "choosing " + lang;
    await language(lang).click();
    await page.waitForFunction(lang => document.documentElement.lang === lang, lang);
    assert.equal(await language(lang).getAttribute("aria-pressed"), "true");
  }

  async function screen(text = "", ending = "bf /work $") {
    step = "checking the rendered terminal";
    await page.waitForFunction(([text, ending]) => {
      const rows = document.querySelector("#terminal .xterm-rows");
      if (!rows) return false;
      const view = Array.from(rows.children, row => row.textContent.replace(/\s+/g, " ").trim())
        .join("\n").trim();
      return view.includes(text) && view.endsWith(ending);
    }, [text, ending]);
  }

  async function enter(command = "") {
    step = "typing in Bash";
    await input.focus();
    if (command) await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }

  async function begin(id) {
    step = "launching " + id;
    await page.locator("#begin-lab").click();
    const session = page.locator("#session:visible").filter({hasText:id});
    const error = page.locator("#launch-error:visible");
    await session.or(error).first().waitFor();
    if (await error.isVisible()) {
      const reason = await error.getAttribute("data-reason");
      const known = ["busy","baseline","unavailable","stale","locked","build","catalogue","docker","launch","snapshot","terminal"];
      throw new Error("Cannot switch to " + id + " · " + (known.includes(reason) ? reason : "unknown"));
    }
    await catalog.waitFor({state: "hidden"});
    await screen();
    assert.equal(new URL(page.url()).hash, "");
    assert.equal(await page.locator("html").getAttribute("lang"), "ru");
    assert.match(await page.locator("#title").innerText(), cyrillic);
  }

  await page.goto(link);
  await catalog.waitFor();
  await item("stock").waitFor();
  const ids = await catalog.locator("[data-case]").evaluateAll(nodes => nodes.map(n => n.dataset.case));
  assert.equal(new Set(ids).size, 51);
  assert.equal(await catalog.locator("[data-case]:visible").count(), 50);
  assert(await page.evaluate(() => performance.getEntriesByType("resource").every(r => !r.name.includes("xterm"))));
  await page.selectOption("#path-compact", "first");
  assert.equal(await catalog.locator("[data-case]:visible").count(), 3);
  await page.selectOption("#path-compact", "all");
  assert.equal(await page.locator("html").getAttribute("lang"), "en");
  assert.equal(await language("en").getAttribute("aria-pressed"), "true");
  assert.doesNotMatch(await item("stock").innerText(), cyrillic);
  assert.equal(await page.locator("#with-steps").getAttribute("aria-pressed"), "true");
  await page.evaluate(() => document.fonts.ready);
  assert.match(await page.title(), /Bad Gateway Club/);
  assert(await page.evaluate(() => [...document.fonts].some(f =>
    f.family.includes("Sofia Sans") && f.status === "loaded")));
  await shot("en");
  step = "checking keyboard selection and the incident pager";
  const code = () => page.locator("#pager-code g use").evaluateAll(digits =>
    digits.map(d => d.getAttribute("href").slice(-1)).join(""));
  assert.equal(await code(), "502");
  await item("checkout").focus();
  await page.keyboard.press("ArrowDown");
  assert(await item("rates").evaluate(row => document.activeElement === row));
  assert.equal(await code(), "502");
  await page.keyboard.press("Enter");
  assert.equal(await code(), "503");
  await item("stock").click();
  assert.equal(await page.locator("#pager-icon use").getAttribute("href"), "#stock");
  assert.equal(await page.locator("#pager-code").isVisible(), false);
  await item("checkout").click();
  assert.equal(await page.locator("#begin-lab").isEnabled(), true);
  await page.locator("#on-my-own").click();
  await setLanguage("ru");
  assert(!await page.locator("#first-help").isVisible());
  assert.equal(await page.locator("#preview-command").textContent(), "");
  await page.reload();
  await item("stock").waitFor();
  assert.equal(await page.locator("#on-my-own").getAttribute("aria-pressed"), "true");
  await page.locator("#with-steps").click();
  assert.match(await item("stock").innerText(), cyrillic);
  await shot("ru");
  step = "checking long translated incident titles";
  await page.setViewportSize({width:1280, height:720});
  await item("probes").click();
  assert(await page.locator("#begin-lab").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await page.setViewportSize(desktop);
  for (const [track, names] of [["linux", ["rates", "queue", "space"]],
                                ["build", ["pipeline", "artifact", "regression"]],
                                ["capacity", ["events", "zombies", "starvation"]],
                                ["watch", ["oom", "blindspot", "slo"]],
                                ["volumes", ["readonly", "tfplan", "backup"]],
                                ["dbops", ["slowquery", "writers", "backup"]],
                                ["cascade", ["stock", "flush", "ledger"]],
                                ["truth", ["prices", "profile", "report"]],
                                ["shiftwork", ["digest", "events", "flush"]],
                                ["shops", ["storefront", "blindspot", "canary"]],
                                ["signals", ["alerts", "latency", "retries"]],
                                ["recovery", ["probes", "deploy", "ledger"]],
                                ["state", ["receipt", "billing", "writers"]],
                                ["surge", ["drain", "backlog", "canary"]],
                                ["edgeops", ["clients", "cutover", "storage"]],
                                ["consistency", ["profile", "report", "rollback"]],
                                ["ai", ["inference", "evals", "modelgate", "copilot"]]]) {
    await page.selectOption("#path-compact", track);
    assert.deepEqual(await catalog.locator("[data-case]:visible").evaluateAll(
      nodes => nodes.map(n => n.dataset.case)), names);
    for (const name of names) {
      await item(name).click();
      assert.match(await page.locator("#preview-target").textContent(), cyrillic);
      assert.equal(await page.locator("#preview-command").textContent(),
        name === names.at(-1) ? "" : await page.evaluate(id => INCIDENTS[id].probe, name));
      if (name === names.at(-1)) {
        assert.equal(await page.locator("#on-my-own").getAttribute("aria-pressed"), "true");
        await page.locator("#with-steps").click();
      }
    }
    await shot(track);
  }
  await page.selectOption("#path-compact", "all");
  await item("checkout").click();
  await page.locator("#theme").click();
  await shot("dark");
  await page.reload();
  await catalog.waitFor();
  assert.equal(await page.locator("html").getAttribute("data-theme"), "dark");
  for (const width of [820, 390, 320]) {
    step = "resizing to " + width;
    await page.setViewportSize({width, height: 844});
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    if (width === 390) {
      await shot("mobile");
      await item("uploads").click();
      await page.locator("#selected-lab").screenshot({path:"out/choose-mobile-preview.png"});
      await page.locator("#jump-list").click();
      assert(await item("uploads").evaluate(el => el === document.activeElement));
    }
  }
  await page.setViewportSize(desktop);
  await page.evaluate(() => {document.documentElement.style.fontSize = "125%";});
  await shot("large");
  await page.evaluate(() => {document.documentElement.style.fontSize = "";});
  await page.locator("#theme").click();
  await item("stock").focus();
  await page.keyboard.press("Enter");
  assert(await catalog.isVisible());
  assert.equal(sockets, 0);
  assert(!await input.isVisible());
  await begin("stock");
  const probe = "http 8080/stock";
  assert.equal(await insert.locator("code").innerText(), probe);
  await enter("marker=retained");
  await screen("marker=retained");
  await insert.click();
  await screen("", "bf /work $ " + probe);
  const before = sockets;
  await setLanguage("en");
  assert.doesNotMatch(await page.locator("#title").innerText(), cyrillic);
  assert.equal(await insert.locator("code").innerText(), probe);
  await screen("", "bf /work $ " + probe);
  await enter();
  const event = page.locator("#activity [data-kind=probe] strong").first();
  await event.waitFor();
  assert.doesNotMatch(await event.innerText(), cyrillic);
  await enter("check");
  await screen("Recovery is incomplete");
  await page.locator("#activity [data-kind=check]").first().waitFor();
  await setLanguage("ru");
  assert.equal(sockets, before);
  assert.match(await event.innerText(), cyrillic);
  assert.match(await page.locator("#feed-title").innerText(), cyrillic);
  assert.match(await page.locator("#verdict").innerText(), cyrillic);
  await screen("Recovery is incomplete");
  await enter("echo active-$marker");
  await screen("\nactive-retained\n");
  await shot("stock");
  assert.equal(await page.locator("#reader-criteria li").count(), 3);
  await page.locator("#live-proof summary").click();
  await page.locator("#live-proof [data-option='1']").click();
  assert(await page.locator("#live-proof .fail").isVisible());
  await page.locator("#live-proof [data-option='0']").click();
  assert(await page.locator("#live-proof .pass").isVisible());
  await page.locator("#live-proof summary").click();
  await page.locator("#all-labs").click();
  await page.locator("#resume-training").click();
  await catalog.waitFor({state:"hidden"});
  await screen("active-retained");
  await page.locator("#step-next").click();
  await page.reload();
  await page.locator("#connection.pass").waitFor();
  await screen("active-retained");
  assert.match(await page.locator("#step-position").innerText(), /2 из 5/);
  await page.locator("#all-labs").click();
  await catalog.waitFor();
  await page.keyboard.press("Escape");
  await catalog.waitFor({state: "hidden"});
  assert.match(await page.locator("#step-position").innerText(), /2 из 5/);
  await page.locator("#step-back").click();
  await enter("echo returned-$marker");
  await screen("\nreturned-retained\n");
  await page.locator("#all-labs").click();
  await item("prices").click();
  assert(await page.locator("#switch-warning").isVisible());
  await begin("prices");
  assert.equal(await page.locator("#connection").getAttribute("class"), "pass");
  assert.match(await page.locator("#step-response").innerText(), /Enter/);
  assert.match(await page.locator("#step-position").innerText(), /1 из 5/);
  assert.equal(await insert.locator("code").innerText(), "http 8080/prices/tea");
  await shot("prices");
  await require("./mentor.cjs")(page);
  await page.locator("#step-next").click();
  await page.locator("#step-next").click();
  await page.locator("#step-next").click();
  await page.locator("#step-next").click();
  await page.locator("#step-explain").click();
  await shot("mentor");
  await page.locator("#all-labs").click();
  await page.locator("#open-history").click();
  await page.waitForFunction(() => document.querySelectorAll("#attempts li").length === 2);
  await shot("history");
  await page.locator("#open-history").click();
  await page.selectOption("#path-compact", "signals");
  await item("alerts").click();
  await page.locator("#with-steps").click();
  await begin("alerts");
  await insert.click();
  await enter();
  await screen("false, false, false, false");
  await enter("sed -i s/threshold=10/threshold=5/ alerts.conf && reload alerts");
  await page.locator("#activity [data-kind=reload]").first().waitFor();
  await page.locator("#activity [data-kind=check]").first().waitFor();
  assert.equal(await page.locator("#reader-criteria [data-outcome=pass]").count(), 1);
  assert(await page.locator("#comparison").isVisible());
  assert.match(await page.locator("#comparison").innerText(), /При длительном сбое оповещение не сработало/);
  await shot("partial");
  await enter("sed -i s/minutes=1/minutes=3/ alerts.conf && reload alerts");
  await page.locator("#activity [data-kind=restored]").first().waitFor();
  await page.waitForFunction(() => !document.querySelector("#review").hidden);
  await page.locator("#review summary").click();
  assert.match(await page.locator("#review p").innerText(), cyrillic);
  await shot("alerts");
  await page.locator("#all-labs").click();
  await page.selectOption("#path-compact", "recovery");
  await item("ledger").click();
  await page.locator("#with-steps").click();
  await begin("ledger");
  await page.locator("#step-next").click();
  await page.locator("#step-next").click();
  assert.match(await insert.locator("code").innerText(), /SELECT/);
  await insert.click();
  await enter();
  await screen("backup-1100.db");
  await shot("ledger");
  await enter("exit 0");
  await page.locator("#offline").waitFor();
  assert.match(await page.locator("#reopen").textContent(), /^\.\/bgc --web --session choose-/);
  assert.match(await page.locator("#connection").innerText(), /закрыта/);
  assert.deepEqual(errors, []);
  console.log("PASS ", browser.version(), "50 labs, default EN, persistent RU, keyboard, 320–1440, " +
    "unchanged Bash and input, translated timeline, switch to another lab");
}

(async () => {
  const browser = await chromium.launch({channel: "chrome", args: [
    "--disable-background-networking", "--disable-component-update", "--disable-sync"]});
  try {
    await exercise(browser);
  } finally { await browser.close(); }
})().catch(err => {
  const reason = String(err.message).replaceAll(link, "[local chooser]").replace(/[a-f0-9]{32}/gi, "[redacted]");
  console.error(step + " failed: " + reason);
  process.exitCode = 1;
});
