// Real catalogue, container manager and PTY. Invoked by tests/containers.py.
"use strict";
const assert = require("node:assert/strict");
const {spawnSync} = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const {chromium} = require("playwright");
const {link, session} = JSON.parse(fs.readFileSync(0, "utf8"));
assert(/^http:\/\/127\.0\.0\.1:\d+\/#choose=[a-f0-9]{32}$/.test(link));
assert(/^manage-[a-f0-9]{14}$/.test(session));
const host = new URL(link);
const output = process.env.BGC_MODES_OUT;
const audit = process.env.BREAKFIX_AXE === "1";
const desktop = {width:1440, height:940};
let step = "opening the catalogue";

// Do not log, mutate or count containers from other sessions.
function status(expected) {
  const result = spawnSync("./bgc", ["status"], {encoding:"utf8", timeout:45000});
  assert.equal(result.status, 0);
  const own = {};
  const name = new RegExp("^(bgc|breakfix)-([a-z]+)-" + session + "$");
  for (const line of result.stdout.split("\n")) {
    const [container, state] = line.split(/\s+/);
    const match = container.match(name);
    if (!match) continue;
    assert.equal(match[1], "bgc");
    assert(!Object.hasOwn(own, match[2]));
    own[match[2]] = state;
  }
  assert.deepEqual(own, expected);
}

async function exercise(browser) {
  const page = await browser.newPage({viewport:desktop, locale:"ru-RU", colorScheme:"light",
    reducedMotion:"reduce", serviceWorkers:"block"});
  page.setDefaultTimeout(50000);
  const errors = [];
  page.on("pageerror", () => errors.push("page"));
  page.on("websocket", socket => {
    const url = new URL(socket.url());
    if (url.protocol !== "ws:" || url.host !== host.host || url.search || url.hash) errors.push("socket");
  });
  await page.route("**/*", route => {
    const url = new URL(route.request().url());
    if (url.origin === host.origin && !url.search) return route.continue();
    errors.push("request");
    return route.abort();
  });
  if (audit) await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  const el = selector => page.locator(selector);
  const click = selector => el(selector).click();
  const dialog = el("dialog#containers[open]");
  const row = id => dialog.locator("[data-container='" + id + "']");
  const action = (name, id) => (id ? row(id) : dialog).locator("[data-action=" + name + "]");
  const item = id => el("#lab-rows [data-case='" + id + "']");
  const warning = dialog.locator("#containers-warning");

  async function shot(key) {
    step = "checking " + key;
    await page.mouse.move(0, 0);
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(errors, []);
    assert(!/[a-f0-9]{32}/i.test(await el("body").innerText()));
    assert(await dialog.evaluate(node => {
      const box = node.getBoundingClientRect();
      return document.documentElement.scrollWidth <= innerWidth && node.scrollWidth <= node.clientWidth + 1 &&
        box.left >= -1 && box.top >= -1 && box.right <= innerWidth + 1 && box.bottom <= innerHeight + 1;
    }));
    if (output) await page.screenshot({path:path.join(output, "containers-" + key + ".png"),
      style:"#session { visibility:hidden }"});
    if (audit) {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v => v.id));
      if (issues.length) console.log("axe " + key, issues.join(", "));
      assert.deepEqual(issues, []);
    }
  }

  async function verify(expected) {
    const count = Object.keys(expected).length;
    await dialog.locator("[data-action=refresh]:enabled").waitFor();
    await dialog.locator("#containers-count").filter({hasText:new RegExp(count + "\\s*/\\s*4")}).waitFor();
    for (const [id,state] of Object.entries(expected)) {
      await dialog.locator("[data-container='" + id + "'][data-state=" + state + "]").waitFor();
      assert.equal(await row(id).locator("code").innerText(), "bgc-" + id + "-" + session);
    }
    assert.equal(await dialog.locator("[data-container]").count(), count);
    assert.equal(await dialog.locator("[role=alert]:visible").count(), 0);
    assert.equal(new URL(page.url()).hash, "");
    status(expected);
  }

  async function preview(id) {
    await warning.waitFor();
    assert.equal(await dialog.locator("code").innerText(), "bgc-" + id + "-" + session);
    assert(await action("cancel").evaluate(node => document.activeElement === node));
  }

  async function screen(line = "") {
    await page.waitForFunction(line => {
      const rows = document.querySelector("#terminal .xterm-rows");
      if (!rows) return false;
      const view = Array.from(rows.children, row => row.textContent.replace(/\s+/g," ").trim());
      return (!line || view.includes(line)) && view.join("\n").trim().endsWith("bf /work $");
    }, line);
  }

  async function enter(command) {
    await el("#terminal textarea").focus();
    await page.keyboard.type(command);
    await page.keyboard.press("Enter");
  }

  async function terminal(id) {
    await el("#catalog").waitFor({state:"hidden"});
    await el("#session:visible").filter({hasText:id + " / " + session}).waitFor();
    await el("#connection.pass").waitFor();
    await screen();
    assert.equal(await el("#open-containers").isVisible(), false);
    assert.equal(await el("html").getAttribute("lang"), "ru");
    assert.equal(new URL(page.url()).hash, "");
  }

  async function begin(id) {
    step = "starting " + id;
    await item(id).click();
    await click("#begin-lab");
    await terminal(id);
  }

  async function catalogue() {
    await click("#all-labs");
    await el("#catalog").waitFor();
  }

  await page.goto(link);
  await el("#begin-lab:enabled").waitFor();
  assert.equal(await el("html").getAttribute("lang"), "en");
  await click("#open-containers");
  await verify({});
  await action("refresh").click();
  await verify({});
  await shot("empty");
  await action("close").click();
  await click("#language [data-lang=ru]");
  await begin("stock");
  step = "writing to tmpfs";
  await enter("echo club-note > manager.txt && cat manager.txt");
  await screen("club-note");
  await catalogue();
  await click("#open-containers");
  await verify({stock:"running"});
  await action("pause", "stock").click();
  await preview("stock");
  await shot("pause");
  status({stock:"running"});
  step = "confirming pause and reopening the catalogue";
  await action("confirm").click();
  await verify({stock:"paused"});
  await warning.waitFor({state:"hidden"});
  await shot("paused");
  step = "resuming the paused attempt from the manager";
  await action("open", "stock").click();
  await terminal("stock");
  await enter("echo resumed-$(cat manager.txt)");
  await screen("resumed-club-note");
  status({stock:"running"});

  await catalogue();
  await begin("rates");
  status({stock:"paused", rates:"running"});
  await catalogue();
  await begin("stock");
  step = "checking the original file after two automatic switches";
  await enter("echo restored-$(cat manager.txt)");
  await screen("restored-club-note");
  status({stock:"running", rates:"paused"});
  await catalogue();
  await begin("queue");
  await catalogue();
  await begin("uploads");
  await catalogue();
  await click("#theme");
  assert.equal(await el("html").getAttribute("data-theme"), "dark");
  step = "trying to launch a fifth lab";
  await item("prices").click();
  await click("#begin-lab");
  const full = {stock:"paused", rates:"paused", queue:"paused", uploads:"running"};
  await verify(full);
  await dialog.locator("#containers-limit[data-full=true]").waitFor();
  assert.equal(await row("uploads").locator("[data-action=discard]:visible:enabled").count(), 0);
  await shot("full");
  await page.setViewportSize({width:320, height:680});
  await shot("narrow");
  step = "cancelling removal";
  await action("discard", "rates").click();
  await preview("rates");
  await shot("confirm-narrow");
  await action("cancel").click();
  await warning.waitFor({state:"hidden"});
  await verify(full);
  await page.setViewportSize(desktop);
  await action("discard", "rates").click();
  await preview("rates");
  await shot("confirm");
  step = "discarding the paused attempt";
  await action("confirm").click();
  await dialog.locator("#containers-limit[data-full=false]").waitFor();
  await verify({stock:"paused", queue:"paused", uploads:"running"});
  await action("close").click();
  step = "retrying the same selection";
  assert.equal(await item("prices").getAttribute("aria-pressed"), "true");
  await click("#begin-lab");
  await terminal("prices");
  status({stock:"paused", queue:"paused", uploads:"paused", prices:"running"});
  step = "exiting Bash";
  await enter("exit");
  await el("#offline.ended").waitFor();
  assert.match(await el("#issue").textContent(), /bgc status/);
  assert.deepEqual(errors, []);
  console.log("PASS  Chrome manager, explicit and automatic pause, tmpfs, limit, cancel, discard, retry, 320px");
}

(async () => {
  const browser = await chromium.launch({channel:"chrome", args:["--disable-sync","--disable-background-networking"]});
  try { await exercise(browser); }
  finally { await browser.close(); }
})().catch(error => {
  // Playwright traces may include private URLs and rendered terminal output.
  console.error("FAIL  " + step + " (" + error.name + ")");
  process.exitCode = 1;
});
