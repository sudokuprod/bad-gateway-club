// Real browser-to-Bash journey. The ephemeral URL arrives only over stdin.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const {chromium} = require("playwright");
const link = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#desk=[a-f0-9]{32}$/.test(link));
const address = new URL(link);
const desktop = {width: 1440, height: 940};
let step = "opening the browser";

async function investigate(browser) {
  const page = await browser.newPage({viewport: desktop, colorScheme: "light",
    reducedMotion: "reduce", serviceWorkers: "block"});
  page.setDefaultTimeout(16000);
  const errors = [];
  let loads = 0, versioned = 0;
  page.on("pageerror", () => errors.push("Page error"));
  page.on("load", () => loads++);
  page.on("websocket", socket => {
    if (socket.url() !== "ws://" + address.host + "/terminal") errors.push("Unexpected socket");
  });
  await page.route("**/*", async route => {
    const req = route.request();
    const url = new URL(req.url());
    const headers = await req.allHeaders();
    if (headers["x-bgc-revision"] != null) {
      versioned++;
      if (url.pathname !== "/state" || !/^[0-9]+$/.test(headers["x-bgc-revision"])) errors.push("Invalid state cursor");
    }
    if (url.origin === address.origin && !url.search && req.method() === "GET" && !headers.referer &&
        (url.pathname === "/state" || !headers.authorization)) return route.continue();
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
    assert(await page.locator("#terminal .xterm-screen").isVisible());
    if (page.viewportSize().width === desktop.width) {
      assert(await page.evaluate(() => {
        const bounds = document.querySelector("#bench").getBoundingClientRect();
        return bounds.bottom <= innerHeight + 20 && bounds.height > 420;
      }), "The terminal must stay within the desktop workspace");
    }
    assert(!(await page.locator("body").innerText()).includes(address.hash.slice(6)));
    await page.screenshot({path: "out/desk-" + name + ".png", fullPage: true});
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id, v.nodes.map(n => n.target)]));
      console.log("axe " + name, JSON.stringify(issues));
      assert.deepEqual(issues, []);
    }
  }

  function waitText(selector, text) {
    step = "waiting for " + selector + " " + text;
    return page.waitForFunction(([selector, text]) =>
      document.querySelector(selector)?.textContent.includes(text), [selector, text]);
  }

  // Read only what xterm rendered. Ignore padding, non-breaking spaces and the cursor.
  async function screen(text = "", end = "bf /work $", excluding = "") {
    step = "waiting for rendered Bash " + (text || end);
    await page.waitForFunction(([text, end, excluding]) => {
      const rows = document.querySelector("#terminal .xterm-rows");
      if (!rows) return false;
      const view = Array.from(rows.children, row => row.textContent.replace(/\s+/g, " ").trim())
        .join("\n").trim();
      return view.includes(text) && view.endsWith(end) && (!excluding || !view.includes(excluding));
    }, [text, end, excluding]);
  }

  const input = page.locator("#terminal .xterm textarea");
  async function enter(command) {
    step = "typing in Bash";
    await input.focus();
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }

  await page.goto(link);
  await waitText("#connection", "Live");
  await screen();
  assert.equal(new URL(page.url()).hash, "");
  await page.locator("#expand").click();
  await page.waitForFunction(() => document.getElementById("console").classList.contains("wide"));
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => !document.getElementById("console").classList.contains("wide"));
  await screen();
  await shot("ready");
  const guided = page.locator("#guide-toggle");
  const insert = page.locator("#step-command");
  const next = page.locator("#step-next");
  assert(!await page.locator("#insert-probe").isVisible());
  await guided.click();
  await waitText("#step-position", "Step 1 of 5");
  assert(await page.locator("#step-back").isDisabled());
  await insert.click();
  await screen("", "bf /work $ http 8080/orders", "HTTP 502");
  assert(await input.evaluate(el => document.activeElement === el));
  assert.equal(await page.locator("#activity [data-kind=probe]").count(), 0);
  await page.keyboard.press("Enter");
  await screen("HTTP 502 Bad Gateway");
  await waitText("#step-response", "HTTP 502");
  await next.click();
  await insert.click();
  await screen("", "bf /work $ http 8080/health");
  await page.keyboard.press("Enter");
  await screen("HTTP 200 OK");
  await waitText("#step-response", "HTTP 200");
  await shot("guided");
  await page.locator("#step-explain").click();
  await page.locator("[data-lang=ru]").click();
  assert.match(await page.locator("#step-clue").innerText(), /[а-яё]/i);
  assert.equal(await insert.locator("code").innerText(), "http 8080/health");
  await shot("guided-ru");
  await page.locator("[data-lang=en]").click();
  for (const n of [3, 4, 5]) {
    await next.click();
    await waitText("#step-position", "Step " + n);
    assert(!await page.locator("#step-clue").isVisible());
  }
  assert.equal(await insert.locator("code").innerText(), "check");
  assert.equal(await page.locator("#checks tr").count(), 0);
  await enter("check");
  await screen("0/5 orders verified");
  await waitText("#verdict", "Open");
  await waitText("#activity li[data-kind=check]", "0/5");
  await page.locator("#step-explain").click();
  await waitText("#step-clue", "still open");
  assert.equal(await page.locator("#checks tr").count(), 1);
  assert.equal(await page.locator("#activity li[data-kind=probe]").count(), 2);
  assert(!/upstream=|Saved route|orders\.local/.test(await page.locator("body").innerText()));
  await shot("open");
  await page.locator("#theme").click();
  await shot("dark");
  for (const width of [820, 390, 320]) {
    step = "resizing to " + width;
    await page.setViewportSize({width, height: 844});
    await page.waitForFunction(() => {
      const screen = document.querySelector("#terminal .xterm-screen");
      return screen && screen.getBoundingClientRect().right <= innerWidth + 1;
    });
    if (width === 390) await shot("mobile");
  }
  await page.setViewportSize(desktop);
  await page.waitForFunction(() => document.querySelector("#terminal .xterm-screen").clientWidth > 420);
  await enter("sh -c 'echo running; exec sleep 20'");
  await screen("", "\nrunning");
  await page.keyboard.press("Control+c");
  await screen();
  await enter("echo $?");
  await screen("\n130\n");
  await enter("edit proxy.conf --replace 2 upstream=9120");
  await screen("Settings changed on disk");
  await waitText("#activity li:first-child[data-kind=check] + li[data-kind=edit]", "Saved");
  await waitText("#step-watch", "file was saved");
  assert.equal(await page.locator("#verdict").textContent(), "Open");
  await page.keyboard.press("Control+l");
  await screen("", "bf /work $", "Settings changed on disk");
  const started = Date.now();
  await enter("reload proxy");
  await screen("RESTORED");
  await waitText("#verdict", "All passed");
  const elapsed = (Date.now() - started) / 1000;
  await waitText("#activity li[data-kind=restored]", "5/5");
  assert.equal(await page.locator("#checks tr").count(), 5);
  await waitText("#step-position", "Restored");
  assert.equal(await insert.locator("code").innerText(), "review");
  await shot("restored");
  await guided.click();
  assert(!await page.locator("#walkthrough").isVisible());
  await page.locator("[data-lang=ru]").click();
  assert.match(await page.locator("#verdict").innerText(), /[а-яё]/i);
  assert.match(await page.locator("#review p").textContent(), /[а-яё]/i);
  assert.equal(await page.locator("#insert-probe code").textContent(), "review");
  await screen("RESTORED");
  await page.locator("[data-lang=en]").click();
  await waitText("#verdict", "All passed");
  assert.equal(loads, 1);
  assert.deepEqual(errors, []);
  await enter("marker=retained");
  await screen("marker=retained");
  step = "reattaching the same tab";
  await page.reload();
  await waitText("#connection", "Live");
  await screen("marker=retained");
  await enter("echo resumed-$marker");
  await screen("resumed-retained");
  await waitText("#verdict", "All passed");
  assert.equal(loads, 2);
  assert(versioned > 1, "The interactive desk did not subscribe to snapshot updates");
  await page.setViewportSize({width: 1280, height: 720});
  await page.evaluate(() => {document.documentElement.style.fontSize = "125%";});
  await shot("large");
  await enter("seq 1 54000");
  await screen("54000");
  await enter("echo output-drained");
  await screen("\noutput-drained\n");
  await enter("exit 0");
  await page.waitForFunction(() => document.querySelector("#connection").textContent !== "Live");
  assert.deepEqual(errors, []);
  console.log("PASS ", browser.version(), "single tab, inserted probe, keyboard, Ctrl-C, live timeline, " +
    "320–1440, expand, resume, long output, recovery visible in " + elapsed.toFixed(3) + "s");
}

(async () => {
  const browser = await chromium.launch({channel: "chrome", args: [
    "--disable-background-networking", "--disable-component-update", "--disable-sync"]});
  try {
    await investigate(browser);
  } finally { await browser.close(); }
})().catch(err => {
  const reason = String(err.message).replaceAll(link, "[local desk]").replace(/[a-f0-9]{32}/gi, "[redacted]");
  console.error(step + " failed: " + reason);
  process.exitCode = 1;
});
