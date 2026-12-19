// Real browser checks for the on-call chain. Called with an ephemeral private
// launcher URL on stdin, exactly like the existing catalogue acceptance suite.
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const {chromium} = require("playwright");
const link = fs.readFileSync(0,"utf8");
assert(/^http:\/\/127\.0\.0\.1:\d+\/#choose=[a-f0-9]{32}$/.test(link));
const host = new URL(link).origin;
const output = process.env.BGC_MODES_OUT;
async function test(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:940},colorScheme:"light",
    reducedMotion:"reduce",serviceWorkers:"block"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.name));
  page.setDefaultTimeout(18000);
  await page.route("**/*",route => new URL(route.request().url()).origin === host ? route.continue() : route.abort());
  if (process.env.BREAKFIX_AXE === "1") await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  const el = q => page.locator(q);
  const click = q => el(q).click();
  async function shot(key) {
    await page.mouse.move(0,0);
    await page.evaluate(() => document.fonts.ready);
    assert.deepEqual(errors,[]);
    assert(!/[a-f0-9]{32}/i.test(await el("body").innerText()));
    if (output) await page.screenshot({path:path.join(output,"live-"+key+".png"),style:"#session { visibility:hidden }"});
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id,v.nodes.map(n => n.target)]));
      assert.deepEqual(issues,[],key);
    }
  }
  async function cmd(text) {
    await el("#terminal textarea").focus();
    await page.keyboard.type(text);
    await page.keyboard.press("Enter");
  }
  await page.goto(link);
  await el("#begin-lab:enabled").waitFor();
  await click("[data-lang=ru]");
  await shot("catalogue");
  await click("[data-mode=review]");
  for (const id of ["A","restart","A"]) await click("[data-event="+id+"]");
  await click("#compare-revision");
  await el(".study-review[data-found=true]").waitFor();
  await shot("review");
  await page.keyboard.press("Escape");
  await click("[data-mode=shift]");
  await click("dialog .study-primary");
  const retry = process.env.BGC_BRANCH === "retries";
  let batch;
  const repairs = retry ? {
    rollout:"sed -i 's/^pool=.*/pool=9144,9143,9142,9141/' rollout.conf && reload rollout",
    retries:"printf '%s\\n' listen=8080 gateway_retries=0 client_retries=1 retry=safe > retries.conf && reload retries",
    receipt:"printf '%s\\n' listen=8080 identify=order journal=durable > receipt.conf && reload receipt"
  } : {
    rollout:"sed -i 's/^pool=.*/pool=9144,9143,9142,9141/' rollout.conf && reload rollout",
    drain:"printf '%s\\n' listen=8080 drain=finish join=ready > drain.conf && reload drain",
    backlog:"printf '%s\\n' listen=8080 consume=always overflow=retry > backlog.conf && reload backlog"
  };
  for (const [id,fix] of Object.entries(repairs)) {
    await el("#session").filter({hasText:id}).waitFor();
    await el("#connection.pass").waitFor();
    await page.waitForFunction(()=>document.querySelector("#terminal .xterm-rows")?.textContent.includes("/work"));
    await cmd("http 8080/health");
    await el("#activity [data-kind=probe]").first().waitFor();
    if (id === "drain") {
      await click("#all-labs");
      await click("#open-containers");
      await click("[data-container=drain] [data-action=pause]");
      await click("#containers [data-action=confirm]");
      await click("[data-container=drain][data-state=paused] [data-action=open]");
      await el("#connection.pass").waitFor();
      await el("#incident-report").filter({hasText:"2/3"}).waitFor();
      await page.reload();
      await el("#connection.pass").waitFor();
      await el("#incident-report").filter({hasText:"2/3"}).waitFor();
      await click("#step-explain");
      await shot("mentor");
    }
    await cmd(fix);
    await el("#verdict.pass").waitFor();
    await click("#clear");
    await page.waitForFunction(() => !document.querySelector("#terminal .xterm-rows").textContent.includes(".conf"));
    await click("#incident-report");
    await shot("shift-"+id);
    await click("#watch-open");
    await click('[data-order="7"]');
    const orderId=await el(".watch-side h3").innerText();
    if (!batch) batch=orderId;
    assert.equal(orderId,batch);
    const final = ["backlog","receipt"].includes(id);
    const left = final ? 0 : id==="rollout" ? 8 : retry ? 3 : 5;
    assert.equal(await el(".watch-metric strong").last().innerText(), left+" / 8");
    await shot("route-"+id);
    if (final) {
      assert.equal(await el(".watch-trail li").count(),3);
      assert.match(await el(".watch-trail").innerText(),retry ? /рестарт/ : /FIFO/);
      await click('[data-page="review"]');
      const saved = page.waitForEvent("download");
      await click("#watch-save");
      const html = fs.readFileSync(await (await saved).path(),"utf8");
      assert(!/script>|[a-f0-9]{32}|\.conf|B[0-9]{7}|#desk|#choose/i.test(html));
      assert.equal(await el(".watch-review").count(),3);
    }
    await page.keyboard.press("Escape");
    await el("dialog.watch").waitFor({state:"detached"});
    if (final) {
      assert.match(await el("dialog").innerText(),/Смена завершена/);
      const event = page.waitForEvent("download");
      await click("#save-incident");
      const content = fs.readFileSync(await (await event).path(),"utf8");
      assert(!/\.conf|[a-f0-9]{32}|choose-/.test(content));
      assert(content.includes("HTTP") || content.includes("502"));
      await page.keyboard.press("Escape");
      await click("#all-labs");
      await click("#open-history");
      await click("#open-skills");
      await shot("skills");
      await page.keyboard.press("Escape");
      await el("dialog").waitFor({state:"detached"});
      assert(await el("#catalog").isVisible());
      assert(await el("#open-skills").evaluate(button => button === document.activeElement));
      await page.keyboard.press("Escape");
      await el("#catalog").waitFor({state:"hidden"});
    } else await click("[data-stage="+(retry ? (id==="rollout" ? "retries" : "receipt") : (id==="rollout" ? "drain" : "backlog"))+"]");
  }
  await cmd("exit");
  await el("#offline.ended").waitFor();
  assert.match(await el("#issue").textContent(), /bgc status/);
  assert.deepEqual(errors,[]);
  console.log("PASS real Bash on-call handover across three measured recoveries, pause and reload, private report, review and skills");
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",args:["--disable-sync","--disable-background-networking"]});
  try {await test(browser);} finally {await browser.close();}
})().catch(err=>{console.error(String(err.stack).replaceAll(link,"[local]").replace(/[a-f0-9]{32}/gi,"[redacted]"));process.exitCode=1;});
