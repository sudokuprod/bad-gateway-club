// Inspect real, bounded workload and AI service responses in a browser PTY.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const link = fs.readFileSync(0, "utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#desk=[a-f0-9]{32}$/.test(link));
const gate = process.argv[2] === "modelgate";
const folder = process.env.BGC_PULSE_OUTPUT || "out";
async function exercise(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:940}, colorScheme:"light",
    reducedMotion:"reduce", serviceWorkers:"block"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  page.setDefaultTimeout(15500);
  await page.route("**/*",route => new URL(route.request().url()).origin === new URL(link).origin ?
    route.continue() : route.abort());
  if (process.env.BREAKFIX_AXE === "1") await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  const el = q => page.locator(q);
  const click = q => el(q).click();
  const wait = (q,hasText) => el(q).filter({hasText}).first().waitFor();
  const terminal = "#terminal .xterm-rows";
  async function command(text) {
    await el("#terminal textarea").focus();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  async function shot(key) {
    await page.evaluate(() => {window.scrollTo(0,0); return document.fonts.ready;});
    await page.mouse.move(0,0);
    assert.deepEqual(errors,[]);
    if (await el(".exp-table").count()) {
      assert(await page.evaluate(() => {
        const headers = [...document.querySelectorAll(".exp-table thead th")];
        const cells = [...document.querySelectorAll(".exp-table tbody tr:first-child > *")];
        return headers.length === 3 && headers.every((h,i) => {
          const a=h.getBoundingClientRect(), b=cells[i].getBoundingClientRect();
          return a.width > 25 && a.bottom <= b.top + 1 && Math.abs(a.x-b.x) < 1;
        });
      }),"Visible and aligned group, quality and cost headings");
    }
    const view = await el(".rail").innerText();
    assert(!/private-sample|scope=|upstream=|[a-f0-9]{32}/.test(view));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [".pulse-panel",".pulse-tabs",document.querySelector("#case-study") ? "#case-study" : document.querySelector("#pulse-meters") ? "#pulse-meters" : ".exp-body"].every(q=>{
        const target=document.querySelector(q);
        return target.scrollWidth <= target.clientWidth+1;
      })),key);
    await page.screenshot({path:path.join(folder,key+".png"),fullPage:true,style:"#session { visibility:hidden }"});
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target)]));
      assert.deepEqual(issues,[],key);
    }
  }
  await page.goto(link);
  await wait(terminal,"/work");
  await click("[data-view=experiment]");
  const lab=process.argv[2];
  if (["oom","readonly","slo","tfplan"].includes(lab)) {
    await el("#case-study").waitFor();
    assert.equal(await el(".inspect-case").count(),0);
    await command("http POST 8080/"+lab+" '{\"id\":\"sample\"}'");
    await el(".inspect-case").waitFor();
    const before=await el(".inspect-case").innerText();
    await el(".case-switch button").last().click();
    assert.notEqual(await el(".inspect-case").innerText(),before);
    await el(".case-switch button").first().click();
    await click("[data-lang=ru]");
    await click("#clear");
    await shot("study-"+lab);
    await page.setViewportSize({width:320,height:760});
    await shot("study-small-"+lab);
    await command("exit");
    await el("#offline.ended").waitFor();
    assert.deepEqual(errors,[]);
    console.log("PASS live opening and control",lab);
    return;
  }
  await shot(gate ? "gate-start" : "wave-start");
  await click("#exp-prefill");
  await wait(terminal,gate ? "candidate" : "wave");
  assert.equal(await el(".exp-table,.exp-inspector").count(),0);
  await page.keyboard.press("Enter");
  if (gate) {
    await wait(".exp-display","Promoted");
    await wait(terminal,"cost (micros)");
    await wait(terminal,"trial-4:v2");
    await wait(".exp-table","8300");
    assert.equal(await el(".exp-slot").count(),4);
    await shot("gate-en");
    await el(".exp-scenario").scrollIntoViewIfNeeded();
    await require("./select-field.cjs")(page,".exp-scenario");
    await click("[data-lang=ru]");
    await shot("gate-ru");
    await el(".exp-scenario").selectOption("cost");
    await click("#exp-prefill");
    await page.keyboard.press("Enter");
    await wait(".exp-table","8301");
    await command("check");
    await el("#verdict.fail").waitFor({state:"attached"});
    assert.match(await el(".exp-table").innerText(),/8301/);
    await command("http POST 8080/modelgate '{\"id\":\"private-sample\",\"state\":\"burst\",\"phase\":\"open\"}'");
    await wait(".exp-flow","В очереди 5");
    await click("#clear");
    await shot("gate-burst");
    await command("sed -i -e s/^scope=.*/scope=locale/ -e s/^compare=.*/compare=paired/ -e s/^rollback=.*/rollback=restart/ modelgate.conf && reload modelgate");
    await page.waitForFunction(() => document.querySelectorAll('#activity [data-kind=check]').length>=2);
    assert.equal(await el("#verdict.fail").count(),1);
    await el(".exp-scenario").selectOption("candidate");
    await click("#exp-prefill");
    await page.keyboard.press("Enter");
    await wait(".exp-slot","Дубль");
    await click("#clear");
    await shot("gate-duplicate");
    await command("sed -i s/rollback=restart/rollback=replay/ modelgate.conf && reload modelgate");
    await el("#exp-check[data-status=restored]").waitFor();
    await click("#clear");
    await click("#exp-prefill");
    await page.keyboard.press("Enter");
    await wait(".exp-flow","4/4");
    assert.equal(await el(".exp-slot[data-issue=true]").count(),0);
    assert.deepEqual(await el(".exp-slot strong").allTextContents(),["v2","v1","v1","v1"]);
    await shot("gate-restored");
  } else {
    await wait(".exp-display","0/12");
    assert.equal(await el(".exp-bar[data-result=bad]").count(),12);
    await click('.exp-bar[data-n="5"]');
    await wait(".exp-inspector","Order 06");
    await shot("wave-en");
    await click("[data-lang=ru]");
    await wait(".exp-inspector","Заказ 06");
    assert.equal(await el('.exp-bar[data-n="5"]').getAttribute("aria-pressed"),"true");
    await shot("wave-ru");
    await command("sed -i s/9210/9120/ proxy.conf && reload proxy");
    await el("#exp-check[data-status=restored]").waitFor();
    await click("#clear");
    await click("#exp-prefill");
    await page.keyboard.press("Enter");
    await wait(".exp-display","12/12");
    await wait(terminal,"12/12 orders verified");
    assert.equal(await el(".exp-bar[data-result=good]").count(),12);
    await click(".exp-bar[data-n='6']");
    await wait(".exp-inspector","Заказ 07");
    await wait(".exp-rate","Δ");
    await shot("wave-restored");
    await click("[data-view=metrics]");
    await wait(".pulse-marks","Восстановлено");
    await shot("wave-actions");
    await click("[data-view=experiment]");
    for (const [profile,label] of [["steady","Ровно"],["ramp","Разгон"]]) {
      await el("#wave-profile").selectOption(profile);
      await click("#exp-prefill");
      await wait(terminal,"wave "+profile);
      await page.keyboard.press("Enter");
      await wait(".exp-rate",label);
      assert(!/Δ/.test(await el(".exp-rate").innerText()));
    }
  }
  await click("#theme");
  await page.setViewportSize({width:1280,height:800});
  await shot(gate ? "gate-dark" : "wave-dark");
  await page.setViewportSize({width:360,height:800});
  await page.evaluate(()=>document.documentElement.style.fontSize="115%");
  await shot(gate ? "gate-small" : "wave-small");
  await command("exit");
  await el("#offline").waitFor();
  assert.equal(await el(".exp-body").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS",gate ? "Model release, isolated language, queue, duplicate and rollback" :
    "Controlled load, write/read pairs, failed and restored orders","· keyboard, real Bash, RU/EN, small, dark, offline");
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",args:["--disable-sync","--disable-background-networking"]});
  try { await exercise(browser); } finally { await browser.close(); }
})().catch(err => {
  console.error(String(err.stack).replaceAll(link,"[local]").replace(/[a-f0-9]{32}/gi,"[redacted]"));
  process.exitCode = 1;
});
