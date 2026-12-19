// UI contract checks using isolated synthetic state. No Docker or external traffic.
// The real PTY and recovery matrix run separately in catalogue.py and verify.py.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {chromium} = require("playwright");
const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root,"web",file));
const setup = JSON.parse(execFileSync("python3",["-B","-c",
  "from observer import *; print(json.dumps([GUIDE_HEAD.decode(), TERMINAL_HEAD.decode(), LIBRARY_HEAD.decode(), ASSETS | DESK_ASSETS | LIBRARY_ASSETS]))"
],{cwd:root}));
const [guide,terminal,catalogue,types] = setup;
const at = "2026-10-01T04:02:12Z";
const host = "http://127.0.0.1:4899/";
const shotDir = process.env.BGC_MODES_OUT;

async function scenario(browser) {
  const page = await browser.newPage({viewport:{width:1440,height:940},reducedMotion:"reduce",colorScheme:"light"});
  const errors = [];
  page.on("pageerror", e => errors.push(e.stack));
  page.setDefaultTimeout(4500);
  let current = null, passed = false, probe = false, history = {};
  const launches = [];
  let rejectNext;
  await page.exposeFunction("selectLab", id => {
    launches.push(id);
    if (rejectNext) {
      const reason = rejectNext;
      rejectNext = null;
      return {error:reason};
    }
    current = id;
    passed = probe = false;
    return {desk:"a".repeat(32)};
  });
  if (process.env.BREAKFIX_AXE === "1") await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
  await page.addInitScript(() => {
    let releasing = false;
    window.WebSocket = class {
      static OPEN = 1;
      static CLOSED = 3;
      constructor(url) {
        if (url.endsWith("/choose") && releasing) throw new Error("Switched before terminal close");
        this.url = url;
        this.readyState = 1;
        setTimeout(() => this.onopen(), 10);
      }
      async send(raw) {
        if (typeof raw !== "string") return;
        const message = JSON.parse(raw);
        if (this.url.endsWith("/choose")) {
          this.onmessage({data:JSON.stringify(await window.selectLab(message.case))});
        } else if (message.token) this.onmessage({data:"ready"});
      }
      close() {
        if (this.readyState !== 1) return;
        this.readyState = 2;
        if (this.url.endsWith("/terminal")) releasing = true;
        setTimeout(() => {
          this.readyState = 3;
          releasing = false;
          this.onclose?.();
        }, 60);
      }
    };
  });
  await page.route("**/*",route => {
    const url = route.request().url();
    assert(url.startsWith(host));
    const file = url.slice(host.length);
    if (!file) return route.fulfill({contentType:"text/html",body:read("index.html").toString().replace(
      '<script defer src="desk.js">',(current ? terminal : guide) + catalogue + '<script defer src="desk.js">')});
    if (file === "library") return route.fulfill({json:{session:"main",active:current,repeat:false,older:{},blocked:[],
      running:current ? [current] : [],identities:{},saved:true,attempts:[],skills:{checkout:["recovered","solo","firstSolo"]},...history}});
    if (file === "state") {
      const timeline = [{at,kind:"start",text:"Synthetic marker must be absent"},
        {at,kind:"note",text:"Private note must be absent"}];
      if (probe) timeline.push({at,kind:"probe",text:"GET :8080/health · HTTP 200"});
      if (passed) timeline.push({at,kind:"restored",text:"Verified"});
      const flow = {batch:50200,complete:passed,incoming:current==="backlog"?248:255,pending:current==="rollout"?255:current==="drain"?248:0,
        done:current==="rollout"?255:current==="drain"?7:248,detail:Array(8).fill(1)};
      return route.fulfill({json:{session:"main",case:current,timeline,flow,status:passed ? "restored" : "open",
        latest:passed ? {case:current,checkedAt:at,passed:true,checks:[{name:"Cold start",ok:true,detail:"Ready"}]} : null}});
    }
    if (Object.hasOwn(types,file)) return route.fulfill({contentType:types[file],body:read(file)});
    return route.abort();
  });
  const click = q => page.locator(q).click();
  async function check(name) {
    await page.evaluate(() => document.fonts.ready);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
      [...document.querySelectorAll("dialog")].every(d => d.scrollWidth <= d.clientWidth)),name);
    assert.deepEqual(errors,[]);
    if (shotDir) await page.screenshot({path:path.join(shotDir,name+".png")});
    if (shotDir && name === "review-en") {
      const field = await page.locator(".review-brief label").boundingBox();
      await page.screenshot({path:path.join(shotDir,"exercise.png"), clip:{
        x:field.x-14,y:field.y-12,width:field.width+28,height:field.height+24
      }});
    }
    if (process.env.BREAKFIX_AXE === "1") {
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id,v.nodes.map(n => n.target)]));
      assert.deepEqual(issues,[],name);
    }
  }
  async function start(mode,id) {
    await click('[data-mode="'+mode+'"]');
    await click("dialog .study-primary");
    await page.locator("#session").filter({hasText:id}).waitFor();
    await page.locator("#connection.pass").waitFor();
  }
  async function expectFailure(reason) {
    await page.locator('#launch-error[data-reason="'+reason+'"]:visible').waitFor();
    assert.equal(await page.locator("#begin-lab").getAttribute("aria-busy"), "false");
  }
  async function reset() {
    current=null;
    await page.goto(host + "#choose=" + "a".repeat(32));
    await page.reload();
    await page.locator("#begin-lab:enabled").waitFor();
  }
  try {
    // A transient catalogue outage must not expire the key or start a lab.
    await page.route(host + "library", route => route.fulfill({status:503}), {times:1});
    await page.goto(host + "#choose=" + "a".repeat(32));
    await expectFailure("catalogue");
    await click("[data-case=stock]");
    await click("#begin-lab");
    await page.locator("#launch-error").waitFor({state:"hidden"});
    assert.equal(await page.locator("[data-case=stock]").getAttribute("aria-pressed"),"true");
    assert.equal(launches.length,0);
    await reset();
    assert.equal(await page.locator("[data-mode]").count(),6);
    await check("catalogue");
    assert.equal(await page.locator("#preview-target li").count(), 3);
    const list = () => page.locator("#lab-rows button:visible").evaluateAll(nodes => nodes.map(n => n.dataset.case));
    const catalogueIDs = await list();
    assert.equal(catalogueIDs.length, 50);
    await click("#quick-topics [data-topic='5']");
    assert((await list()).includes("artifact") && !(await list()).includes("checkout"));
    assert.equal(await page.inputValue("#lab-skill"), "5");
    await click("#quick-topics [data-topic=all]");
    const groups = await page.locator("#lab-skill option").evaluateAll(nodes => nodes.slice(1).map(n => n.value));
    const bySkill = [];
    for (const group of groups) {
      await page.selectOption("#lab-skill", group);
      bySkill.push(...await list());
    }
    assert.deepEqual(bySkill.sort(), [...catalogueIDs].sort());
    await click("#clear-filters");
    await page.fill("#lab-query", "502");
    assert((await list()).includes("checkout") && (await list()).includes("returns"));
    await page.keyboard.press("ArrowDown");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.case), "checkout");
    await click("#clear-filters");
    await page.fill("#lab-query", "чужая корзина");
    assert.deepEqual(await list(), ["storefront"]);
    await page.selectOption("#lab-level", "1");
    assert(await page.locator("#empty-labs").isVisible());
    assert(!await page.locator("#begin-lab").isVisible());
    assert(await page.locator("#begin-lab").isDisabled());
    await check("empty");
    await click("#empty-preview button");
    await page.selectOption("#lab-skill", {label:"Observability"});
    assert((await list()).includes("blindspot"));
    await page.locator("#lab-rows button:visible").first().focus();
    await page.keyboard.press("End");
    assert.equal(await page.evaluate(() => document.activeElement.dataset.case), (await list()).at(-1));
    await click("#clear-filters");
    await click("#path-shortcut");
    assert.deepEqual(await list(), ["checkout","uploads","checkout:repeat"]);
    assert.equal(await page.locator("#path-steps button").count(), 3);
    await click("#path-steps button:nth-child(2)");
    assert.equal(await page.locator("#path-steps button:nth-child(2)").getAttribute("aria-current"), "step");
    await click("#path-shortcut");
    const onPaths = new Set();
    for (const track of await page.locator("#path-compact option").evaluateAll(nodes => nodes.slice(1).map(n => n.value))) {
      await page.selectOption("#path-compact", track);
      for (const id of await list()) onPaths.add(id.split(":")[0]);
    }
    assert.deepEqual(onPaths, new Set(catalogueIDs));
    await page.selectOption("#path-compact", "all");
    await click("[data-case=checkout]");
    assert.equal(launches.length,0);
    await click("[data-mode=practice]");
    assert(!await page.locator("#first-help").isVisible());
    await click("[data-mode=academy]");
    assert(await page.locator("#first-help").isVisible());
    await click("[data-lang=ru]");
    assert.deepEqual(await page.locator("[data-mode]").allTextContents(),
      ["Обучение", "Практика", "Собеседование", "Дежурство", "Вызов", "Ревью"]);
    await click("#open-history");
    await click("#open-skills");
    await check("skills");
    await page.setViewportSize({width:320,height:680});
    await check("skills-small");
    await page.keyboard.press("Escape");
    await click("#open-history");
    await check("catalogue-small");
    await click("#toggle-filters");
    await page.fill("#lab-query","digest");
    assert.deepEqual(await list(), ["digest"]);
    await click("#clear-filters");
    await click("#toggle-filters");
    await require("./select-field.cjs")(page,"#path-compact");
    await page.selectOption("#path-compact", "ai");
    assert.equal(await page.locator("#lab-rows button:visible").count(),4);
    await page.locator("[data-case=inference]:visible").waitFor();
    await check("ai-small");
    await require("./review-ui.cjs")(page,check);
    assert.equal(launches.length,0);
    await page.selectOption("#path-compact", "all");
    await click("[data-case=delivery]");
    await click("[data-mode=review]");
    for (const step of ["A","restart","A"]) await click("[data-event="+step+"]");
    await click("#compare-revision");
    await page.locator(".study-review[data-found=true]").waitFor();
    await check("review-small");
    await click("[data-revision=B]");
    await click("#compare-revision");
    await page.locator(".study-review[data-found=false]").waitFor();
    await click("[data-event=B]");
    await click("#compare-revision");
    await page.locator(".study-review[data-found=true]").waitFor();
    await page.setViewportSize({width:1280,height:720});
    await check("review");
    await page.keyboard.press("Escape");
    await click("[data-case=probes]");
    await check("catalogue-ru");
    assert(await page.locator("#begin-lab").evaluate(el=>el.getBoundingClientRect().bottom<=innerHeight));
    await start("interview","probes");
    await click("#incident-report");
    await check("interview");
    await page.locator("dialog textarea").first().fill("My prediction");
    const downloaded = page.waitForEvent("download");
    await click("#save-incident");
    const content = fs.readFileSync(await (await downloaded).path(),"utf8");
    assert(content.includes("My prediction"));
    assert(!content.includes("must be absent") && !content.includes("a".repeat(32)));
    await page.keyboard.press("Escape");
    await reset();
    // A failed draw stays secret. Only a deliberate retry can resend it.
    const preview = await page.locator("#preview-title").textContent();
    rejectNext = "launch";
    await click("[data-mode=challenge]");
    await click("dialog .study-primary");
    await expectFailure("launch");
    const draw = launches.at(-1), count = launches.length;
    assert.equal(await page.locator("#preview-title").textContent(),preview);
    await click("[data-lang=en]");
    assert.match(await page.locator("#begin-lab").textContent(), /same challenge/i);
    assert.equal(launches.length,count);
    await click("#begin-lab");
    await page.locator("#connection.pass").waitFor();
    assert.equal(launches.length,count+1);
    assert.equal(current,draw);
    await click("[data-lang=ru]");
    assert.notEqual(current,"checkout");
    assert(!await page.locator("#guide-toggle").isVisible());
    await page.reload();
    await page.locator("#connection.pass").waitFor();
    assert(!await page.locator("#guide-toggle").isVisible());
    await reset();
    await start("shift","rollout");
    for (const id of ["drain","backlog"]) {
      passed = true;
      await page.locator("#verdict.pass").waitFor();
      await click("#incident-report");
      await check("oncall-"+id);
      if (id==="drain") rejectNext = "snapshot";
      await click("[data-stage="+id+"]");
      if (id==="drain") {
        await expectFailure("snapshot");
        assert.equal(await page.locator("[data-case=drain]").getAttribute("aria-pressed"),"true");
        await click("#begin-lab");
      }
      await page.locator("#session").filter({hasText:id}).waitFor();
    }
    await page.locator("#connection.pass").waitFor();
    await page.reload();
    await page.locator("#connection.pass").waitFor();
    assert.match(await page.locator("#incident-report").innerText(),/3\/3/);
    await click("#guide-toggle");
    if (await page.locator("#walkthrough").isHidden()) await click("#guide-toggle");
    for (let i=0;i<4;i++) await click("#step-next");
    await click("#step-explain");
    await check("coach");
    passed = true;
    await page.locator("#verdict.pass").waitFor();
    await click("#incident-report");
    assert.match(await page.locator("dialog").innerText(),/Смена завершена/);
    await check("handoff");
    await page.keyboard.press("Escape");
    await reset();
    await click("#with-steps");
    await click("#begin-lab");
    await page.locator("#connection.pass").waitFor();
    await click("#step-explain");
    probe=true;
    await page.locator("#step-clue").filter({hasText:/Последний запрос/}).waitFor();
    await check("adaptive");
    // A profile must not snapshot old attempts while the catalogue is refreshing.
    await page.locator("#open-skills:enabled").waitFor({state:"attached"});
    let release;
    const pending = new Promise(resolve => { release = resolve; });
    await page.route(host + "library", async route => { await pending; await route.abort(); }, {times:1});
    await click("#all-labs");
    await click("#open-history");
    assert(await page.locator("#open-skills").isDisabled());
    release();
    await expectFailure("catalogue");
    assert(await page.locator("#open-skills").isDisabled());
    const beforeReconnect = launches.length;
    await click("#begin-lab");
    await page.locator("#open-skills:enabled").waitFor();
    assert(await page.locator("#launch-error").isHidden());
    assert.equal(launches.length,beforeReconnect);
    await click("#open-history");
    await click("[data-case=ledger]");
    for (const reason of ["busy","baseline","docker","terminal","unavailable","build"]) {
      rejectNext = reason;
      await click("#begin-lab");
      await expectFailure(reason);
      assert.equal(launches.at(-1),"ledger");
    }
    assert.equal(launches.length,beforeReconnect+6);
    assert.match(await page.locator("#launch-error").innerText(),/\.\/bgc --web --session practice-new/);
    assert(await page.locator("#begin-lab").isDisabled());
    await click("[data-case=stock]");
    assert(await page.locator("#launch-error").isHidden());
    await click("#begin-lab");
    await page.locator("#session").filter({hasText:"stock"}).waitFor();
    assert.equal(current,"stock");
    const older = {case:"delivery",id:"a".repeat(20),step:0,help:true,repeat:false,solo:false,opened:at,passed:at};
    const later = (id, n) => ({...older,case:id,id:String(n).repeat(20),passed:"2026-10-0"+n+"T04:02:12Z"});
    history={dynamic:["delivery"],running:["delivery"],identities:{delivery:older.id},
      attempts:[later("rates",4),later("rates",3),older],skills:{delivery:["recovered","guided"],rates:["recovered"]}};
    const openMap=async()=>{await reset();await click("#open-history");await click("#open-skills")};
    const due=page.locator("#spaced-replay");
    await openMap();
    assert.equal(await due.count(),0,"Two attempts on the same case do not create an interval");
    history.attempts.unshift(later("stock",5));
    history.blocked=["delivery:repeat"];
    await openMap();
    assert.equal(await due.count(),0,"Do not recommend an unavailable repeat");
    history.blocked=[];
    await openMap();
    await due.waitFor();
    await check("spaced");
    await page.setViewportSize({width:320,height:680});
    await check("spaced-small");
    assert(await due.evaluate(b => b.getBoundingClientRect().bottom < innerHeight));
    await click("dialog details summary");
    await check("skill-counts");
    rejectNext = "terminal";
    await due.click();
    await expectFailure("terminal");
    rejectNext = "snapshot";
    await click("#begin-lab");
    await expectFailure("snapshot");
    assert.deepEqual(launches.slice(-2),["delivery:repeat","delivery:repeat"]);
    await page.setViewportSize({width:1280,height:720});
    history.skills.delivery.push("alternate");
    await openMap();
    assert.equal(await due.count(),0,"A completed alternate should not be offered again");
    history={skills:{receipt:["guided","recovered"]}};
    await openMap();
    const follow=page.locator("dialog .study-primary");
    assert.equal(await follow.innerText(),await page.evaluate(()=>window.RU_CASES.billing.title));
    await follow.click();
    assert.equal(await page.locator("#preview-title").textContent(),await page.evaluate(()=>window.RU_CASES.billing.title));
    assert(!await page.locator("#first-help").isVisible());
    console.log("PASS six formats, transfer, private report, shift handoff, skill map, guided adaptation and spaced replay (synthetic browser state)");
  } finally {if(errors.length)console.error(errors);await page.close();}
}
(async () => {
  const browser = await chromium.launch({channel:"chrome",args:["--disable-sync","--disable-background-networking"]});
  try {await scenario(browser);} finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
