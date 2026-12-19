// Real browser transfer exercise. All service changes happen inside disposable labs.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { chromium } = require("playwright");
const url = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#choose=[a-f0-9]{32}$/.test(url));

async function geometry(page) {
  const cases = [[1440,900,100],[1440,940,100],[1280,720,100],[1366,768,100],[1024,768,100],
    [1024,768,125],[1280,800,125],[1536,864,100],[390,844,100],[320,640,100]];
  for (const [width, height, size] of cases) {
    await page.setViewportSize({width,height});
    await page.evaluate(size => { document.documentElement.style.fontSize = size + "%"; }, size);
    await page.evaluate(() => new Promise(resolve =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))));
    await page.locator("#terminal textarea").focus();
    const marker = "LINE" + width + height + size;
    await page.keyboard.type("seq 1 36 && echo " + marker);
    await page.keyboard.press("Enter");
    await page.waitForFunction(m => [...document.querySelectorAll(".xterm-rows>div")]
      .some(d => d.textContent.trim() === m), marker);
    await page.keyboard.type("echo OK");
    await page.waitForFunction(() => document.querySelector(".xterm-rows>div:last-child")
      .textContent.replace(/\s+/g," ").includes("echo OK"));
    const fit = await page.evaluate(() => {
      const area = q => document.querySelector(q).getBoundingClientRect();
      const last = area(".xterm-rows>div:last-child"), box = area("#terminal");
      return {rows:document.querySelectorAll(".xterm-rows>div").length,
        bottom:Math.max(0,last.bottom-box.bottom), right:Math.max(0,area(".xterm-screen").right-box.right),
        cursor:Math.max(0,area(".xterm-cursor").bottom-box.bottom)};
    });
    console.log("Fit", width, height, size, JSON.stringify(fit));
    assert(fit.bottom < .5 && fit.right < .5 && fit.cursor < .5 && fit.rows >= 10);
    if (width === 1024 && size === 125) await page.screenshot({path:"out/practice-tablet.png",fullPage:true});
    await page.keyboard.press("Control+u");
    // Wait for the real shell to clear the line before resizing the PTY again.
    await page.waitForFunction(() => {
      const row = document.querySelector(".xterm-rows>div:last-child").textContent;
      return row.includes("/work") && !row.includes("echo OK");
    });
  }
}

async function practice(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:940}, colorScheme:"light",
    reducedMotion:"reduce", serviceWorkers:"block"});
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  const el = q => page.locator(q);
  const click = q => el(q).click();
  async function cmd(text) {
    await el("#terminal textarea").focus();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  async function open(id, button = "#begin-lab") {
    await click(button);
    await el("#session").filter({hasText:id}).waitFor();
    await el("#connection.pass").waitFor();
    await page.waitForFunction(() => document.querySelector("#terminal .xterm-rows")?.textContent.includes("/work"));
  }
  async function restored(replay = false) {
    await el("#verdict.pass").waitFor();
    assert(await el("#review").isVisible());
    await click("#review summary");
    assert.equal(await el("#compare-checkouts").isVisible(), replay);
    if (replay) {
      assert.match(await el("#compare-checkouts").innerText(), /ConnectionRefusedError/);
      await click('[data-lang="ru"]');
      assert.match(await el("#compare-closed").innerText(), /принял соединение/);
      assert.match(await el("#compare-checkouts").innerText(), /rejected virtual host/);
      const inside = await el("#review").evaluate(node => {
        const panel = node.closest(".report").getBoundingClientRect();
        const pair = node.getBoundingClientRect();
        return pair.top >= panel.top && pair.bottom <= panel.bottom + 1;
      });
      assert(inside, "Both observations must fit in the desktop checks pane");
      await page.screenshot({path:"out/practice-pair.png",fullPage:true});
      await click('[data-lang="en"]');
    }
    await click("#all-labs");
    await el("#catalog").waitFor();
  }
  await page.goto(url);
  await page.selectOption("#path-compact", "first");
  await page.screenshot({path:"out/practice-route.png",fullPage:true});
  await open("checkout");
  await cmd("echo first > first.txt");
  await cmd("sed -i s/9210/9120/ proxy.conf && reload proxy");
  await restored();
  await el("#repeat-lab").waitFor();
  await click('[data-case="uploads"]');
  await open("uploads");
  assert(await el("#show-command").isVisible());
  assert(!await el("#step-command").isVisible());
  await click("#show-command");
  await click("#step-command");
  await page.keyboard.press("Enter");
  await el("#activity [data-kind=probe]").first().waitFor();
  await click("#step-next");
  await click("#step-next");
  await click("#show-command");
  assert(!/413/.test(await el("#step-response").innerText()));
  await click("#step-command");
  await page.keyboard.press("Enter");
  await el("#activity [data-kind=probe]").filter({hasText:"201"}).first().waitFor();
  await click('[data-lang="ru"]');
  await click("#step-explain");
  await el("#step-pin input").check();
  await geometry(page);
  await page.setViewportSize({width:1440,height:940});
  await click('[data-lang="en"]');
  await cmd("sed -i s/max_body=512/max_body=1024/ uploads.conf && reload uploads");
  await restored();
  await click('[data-case="checkout:repeat"]');
  await open("rep-");
  assert(!await el("#compare-checkouts").isVisible());
  assert(!await el("#walkthrough").isVisible());
  assert(!await el("#insert-probe").isVisible());
  assert(!/http 8080\/orders|orders\.local/.test(await el("body").innerText()));
  await click("#all-labs");
  await page.selectOption("#path-compact", "edge");
  await click("#with-steps");
  await page.keyboard.press("Escape");
  assert(!await el("#walkthrough").isVisible());
  await cmd("test ! -e first.txt && sed -i s/archive.local/orders.local/ proxy.conf && reload proxy");
  await restored(true);
  await click("#open-history");
  await page.waitForFunction(() => document.querySelector("#track-desc").innerText.includes("3/3"));
  assert.match(await el("#attempts").innerText(),/Replay · Independent/);
  assert.match(await el("#attempts").innerText(),/With help/);
  await page.screenshot({path:"out/practice-result.png",fullPage:true});
  await click("#open-history");
  await click('[data-case="checkout"]');
  await open("choose-");
  await cmd("cat first.txt");
  await page.waitForFunction(() => [...document.querySelectorAll(".xterm-rows>div")]
    .some(row => row.textContent.trim() === "first"));
  await cmd("exit");
  await el("#offline").waitFor();
  assert.match(await el("#reopen").innerText(), /--session choose-/);
  assert.deepEqual(errors, []);
  console.log("PASS  first shift · progressive help, HTTP boundary, 10 layouts, independent alternate, preserved files");
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",args:["--disable-background-networking","--disable-sync"]});
  try { await practice(browser); } finally { await browser.close(); }
})().catch(err => {
  console.error(String(err.stack).replaceAll(url,"[local chooser]").replace(/[a-f0-9]{32}/gi,"[redacted]"));
  process.exitCode = 1;
});
