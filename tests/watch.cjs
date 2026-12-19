"use strict";

const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {pathToFileURL}=require("node:url");
const {chromium}=require("playwright");

(async()=>{
  const browser=await chromium.launch({channel:"chrome",args:["--disable-sync","--disable-background-networking"]});
  try {
    const page=await browser.newPage({viewport:{width:1280,height:900},reducedMotion:"reduce",colorScheme:"light"});
    const errors=[];
    page.on("pageerror",err=>errors.push(err.message));
    page.on("console",msg=>{ if(msg.type()==="error") errors.push(msg.text().slice(0,160)+JSON.stringify(msg.location()).slice(-110)); });
    page.on("request",req=>{ if(!req.url().startsWith("file:") && !req.url().startsWith("data:")) errors.push("external"); });
    page.setDefaultTimeout(4500);
    await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
    const url=pathToFileURL(path.resolve("out/showcase/index.html")).href;
    const el=q=>page.locator(q);
    const click=q=>el(q).click();
    const shot=async(name)=>{
      await page.evaluate(()=>document.fonts.ready);
      await page.screenshot({path:"out/watch-"+name+".png"});
      const issues=await page.evaluate(async()=> (await axe.run()).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)]));
      assert.deepEqual(issues,[],name+" "+JSON.stringify(issues));
      assert(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll(".watch,.watch-view,.watch-board,.inspect-case")].every(e=>e.scrollWidth<=e.clientWidth+1)),name);
      assert.deepEqual(errors,[]);
    };
    await page.goto(url+"#watch");
    await el(".watch[open]").waitFor();
    await shot("desktop");
    await click("#watch-language");
    assert.equal(await el("#watch-title").textContent(),"Путь заказа");
    await click("#watch-language");
    await page.keyboard.press("Escape");
    await click("[data-lang=ru]");
    await click("#field-watch");
    await el(".watch-replicas button:enabled").first().click();
    assert.match(await el(".watch-trail").innerText(),/914[1-4]/);
    await click('[data-order="2"]');
    await click('[data-node="2"]');
    await shot("ru");
    await click('[data-plan="2"]');
    await el(".watch-stop").waitFor();
    await click('[data-plan="1"]');
    await click('[data-branch="drain"]');
    await click('[data-plan="1"]');
    assert.match(await el(".watch-stats").innerText(),/5 \/ 8/);
    await click('[data-branch="backlog"]');
    await click('[data-plan="1"]');
    assert.equal(await el(".watch-review").count(),3);
    await shot("final");
    await click('[data-page="map"]');
    await click('[data-order="7"]');
    assert.match(await el(".watch-trail").innerText(),/FIFO/);
    await click('[data-page="review"]');
    await click('[data-field="actions"]');
    assert.equal(await el(".watch-log").count(),0);
    await click('[data-field="queue"]');
    await shot("review");
    const download=page.waitForEvent("download");
    await click("#watch-save");
    const file=await (await download).path();
    const html=fs.readFileSync(file,"utf8");
    assert(!/script>|\.conf|B50200|<input|<button|<textarea|http:|https:|<form|[a-f0-9]{32}/i.test(html));
    assert.match(html,/Интервьюер|интервьюера/);
    assert(!html.includes("watch-log") && !html.includes("Чтения по репликам"));
    const exported=await browser.newPage({viewport:{width:390,height:800}});
    await exported.setContent(html);
    assert.equal(await exported.locator("section").count(),3);
    assert.equal(await exported.locator("script,input,textarea").count(),0);
    await exported.close();
    await click('[data-page="load"]');
    for (const profile of ["burst","steady","ramp"]) {
      await click('[data-profile="'+profile+'"]');
      assert.equal(await el(".watch-bars button").count(),24);
      await el(".watch-bars button").nth(19).click();
      assert.match(await el(".watch-load p").innerText(),/8 · /);
    }
    await shot("load");
    await click('[data-page="log"]');
    await click(".watch-view .watch-primary");
    await click('[data-plan="1"]');
    await click('[data-branch="retries"]');
    await click('[data-plan="1"]');
    assert.match(await el(".watch-stats").innerText(),/3 \/ 8/);
    await click('[data-branch="receipt"]');
    await click('[data-plan="1"]');
    await click('[data-page="map"]');
    await click('[data-order="6"]');
    assert.match(await el(".watch-trail").innerText(),/рестарт/);
    await shot("receipt");
    await page.keyboard.press("Escape");
    await click("#theme");
    await click("#field-watch");
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:820});
      await shot("dark-"+width);
    }
    await click('[data-page="load"]');
    await shot("tiny-load");
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:1280,height:900});
    for (const id of ["oom","readonly","slo","tfplan"]) {
      await page.goto(url+"#lab="+id);
      await el('#field-replay[data-key="'+id+'-0"] .inspect-case').waitFor();
      await el(".inspect-case").scrollIntoViewIfNeeded();
      if(id==="slo"){
        await el(".inspect-case input").first().fill("2");
        await el(".inspect-case input").last().fill("12");
      }
      if(id==="readonly"){
        await el(".inspect-case select").first().selectOption("EROFS");
        await el(".inspect-case select").last().selectOption("EDQUOT");
      } else {
        const choices=el(".inspect-case button");
        if(id==="tfplan") await choices.last().click();
        else await choices.first().click();
      }
      await el('.inspect-case [data-ok=true]').first().waitFor();
      await shot(id);
      await page.setViewportSize({width:320,height:700});
      await shot(id+"-tiny");
      await page.setViewportSize({width:1280,height:900});
    }
    console.log("PASS both shift branches, queue and receipt IDs, isolated HTML review, three load profiles, four investigations, axe, 320–1440");
  } finally {await browser.close();}
})().catch(err=>{console.error(err.stack);process.exitCode=1;});
