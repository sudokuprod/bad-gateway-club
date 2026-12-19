// Public bundle contract. Exercise both draws using only the embedded recordings.
"use strict";
const assert = require("node:assert/strict");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

(async () => {
  const local = pathToFileURL(path.resolve("out/showcase/index.html")).href;
  const source = process.argv[2] || local;
  if (source !== local) assert.match(source, /^http:\/\/127\.0\.0\.1:\d+\/$/);
  const browser = await chromium.launch({channel:"chrome",args:["--disable-background-networking","--disable-sync"]});
  try {
    const page = await browser.newPage({viewport:{width:1366,height:900}, reducedMotion:"reduce", colorScheme:"light"});
    const errors = [];
    page.setDefaultTimeout(4500);
    page.on("pageerror", e => errors.push(e.message.slice(0,160)));
    page.on("console", msg => {
      if (msg.type() === "error") errors.push(msg.text().slice(0,190));
    });
    page.on("websocket", () => errors.push("unexpected socket"));
    await page.route("**/*", route => {
      if (route.request().url().split("#")[0] === source) return route.continue();
      errors.push("external request");
      return route.abort();
    });
    await page.addInitScript({path:require.resolve("axe-core/axe.min.js")});
    const el = q => page.locator(q);
    const click = q => el(q).click();
    async function audit(name) {
      assert.deepEqual(errors,[]);
      const issues = await page.evaluate(async () => (await axe.run()).violations.map(v =>
        [v.id,v.nodes.map(n => [n.target, n.failureSummary])]));
      assert.deepEqual(issues,[]);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.screenshot({path:"out/showcase-" + name + ".png"});
    }
    await page.goto(source+"#lab=artifact");
    assert.deepEqual(errors,[]);
    await el("#field-replay").waitFor();
    assert.equal(await el("#incidents button, #transfer button").count(),50);
    assert(await el("#import").isHidden());
    await click("[data-lang=ru]");
    await audit("ru");
    assert.match(await el(".field-readings").innerText(),/r42/);
    await click(".field-screen summary");
    assert.match(await el(".field-screen pre").innerText(),/running_sha256/);
    await click(".field-screen summary");
    assert(await el("#incidents button[aria-current]").evaluate(button => {
      const item = button.getBoundingClientRect(), panel = button.parentElement.getBoundingClientRect();
      return item.top >= panel.top - 1 && item.bottom <= panel.bottom + 1;
    }));
    await el("#reader-query").fill("explain sqlite");
    assert.equal(await el("#incidents button:visible").count(),1);
    assert.equal(await el("#incidents button:visible").getAttribute("data-id"),"slowquery");
    await el("#reader-query").fill("");
    await click(".field-actions button:nth-child(3)");
    await click("#field-prove");
    await click(".proof button[data-option='1']:visible");
    assert(await el("#field-partial").isHidden());
    await click(".proof button[data-option='0']:visible");
    assert(await el("#field-full").isVisible());
    assert.match(await el("#field-full").innerText(),/прод/);
    await audit("decision");
    await click("#field-partial");
    assert(await el("#reader-criteria [data-outcome=fail]").count());
    await audit("partial");
    await click("#field-full");
    assert.equal(await el("#reader-criteria [data-outcome=pass]").count(),3);
    await click("#field-checks");
    await audit("restored");
    await click("#field-next");
    assert(await el("#field-prove").isDisabled());
    await click("[data-id=slowquery]");
    assert.equal(new URL(page.url()).hash,"#lab=slowquery");
    await page.goBack();
    await el('#field-replay[data-key="artifact-1"]').waitFor();
    await page.goto(source+"#lab=checkout");
    await el("#practice").waitFor();
    await click("#fix");
    assert(await el("#repairs").isHidden());
    await click("#demo-question button");
    await click("#fix");
    const refused = (await el("#output").innerText()).includes("ConnectionRefusedError");
    await click("#demo-question [data-option='" + (refused ? 0 : 1) + "']");
    await click("#repairs button:nth-child("+(refused?1:2)+")");
    await click("#try-ai");
    assert(await el("#quality-trial").isVisible());
    await click("#split-results");
    await click("#hold");
    assert((await el("#quality-verdict").innerText()).length > 8);
    await click("#theme");
    await click("[data-lang=en]");
    await audit("dark");
    const count = await page.evaluate(() => {
      let count = 0;
      for (const [id, draws] of Object.entries(FIELD)) {
        choose(id,false);
        if (now.demo) setMode(false);
        for (let attempt = 0; attempt < 2; attempt++) {
          const index = Number($("#field-replay").dataset.key.split("-")[1]);
          const run = draws[index];
          const groups = TRAINING[id].checks.flat();
          if (new Set(groups).size !== groups.length) throw Error("repeated check " + id);
          if (!$("#field-prove").disabled) throw Error("missing probe " + id);
          const checks = run.reports[1].checks.map(c => c.name);
          const extras = checks.filter(name => !groups.includes(name) &&
            !["Service continuity", "Saved settings", "Cold start"].includes(name));
          if (extras.length || groups.some(name => !checks.includes(name))) throw Error("coverage " + id + " " + extras);
          let unlocked = false, rendered = false;
          [...document.querySelectorAll(".field-actions button")].forEach((btn, n) => {
            btn.click();
            rendered ||= !!$(".field-screen .field-readings, .release-search, .inspect-case");
            if ($(".field-screen pre").textContent !== run.output[n]) throw Error("trace " + id);
            if (!$("#field-prove").disabled && !unlocked) {
              if (run.output[n] === draws[1-index].output[n]) throw Error("indistinguishable evidence " + id);
              unlocked = true;
            }
          });
          if (["deploy","events","stock","uploads","cutover","alerts","artifact","slowquery","pipeline",
               "starvation","zombies","backup","regression","oom","readonly","tfplan","slo"].includes(id) && !rendered) throw Error("missing reading " + id);
          $("#field-prove").click();
          $("#field-replay [data-option='" + index + "']").click();
          if ($("#field-full").hidden || $("#field-partial").hidden ||
              new Set([...document.querySelectorAll(".field-plans button")].map(b => b.textContent)).size !== 2)
            throw Error("missing alternative " + id);
          if (attempt === 1) {
            $("#field-full").click();
            if (now.phase !== 1 || !$("#verdict.pass")) throw Error("direct success " + id);
          }
          $("#field-partial").click();
          if (now.phase !== 2 || !$("#checks .fail")) throw Error("false recovery " + id);
          $("#field-full").click();
          if (document.querySelectorAll("#reader-criteria [data-outcome=pass]").length !== 3 ||
              $("#comparison").hidden || !$("#verdict.pass")) throw Error("outcome " + id);
          $("#field-next").click();
          count++;
        }
      }
      window.scrollTo(0,0);
      return count;
    });
    assert.equal(count,100);
    await page.setViewportSize({width:320,height:680});
    await page.goto(source+"#lab=regression");
    await click("[data-lang=ru]");
    await audit("small");
    const probe = n => click("[data-build='" + n + "']");
    for (const n of [2,3,4,5]) await probe(n);
    assert.equal(await el(".release-search").getAttribute("data-result"),"limit");
    await click(".release-search > button");
    await el("[data-build='6']").focus();
    await page.keyboard.press("Enter");
    await click("[data-lang=en]");
    assert.match(await el(".release-search [role=status]").innerText(),/1\/4/);
    await click("[data-lang=ru]");
    for (const n of [9,8]) await probe(n);
    assert.equal(await el(".release-search").getAttribute("data-result"),"solved");
    await audit("builds");
    await click("#field-next");
    for (const n of [6,3,4,5]) await probe(n);
    assert.equal(await el(".release-search").getAttribute("data-result"),"solved");
    await click("#field-next");
    await click(".field-actions button:nth-child(4)");
    await click("#field-prove");
    await audit("small-proof");
    await click("#field-replay [data-option='0']");
    await audit("small-choice");
    await click("#field-partial");
    await audit("small-result");
    assert.deepEqual(errors,[]);
    console.log("PASS showcase · 100 recordings · 400 commands · partial and restored checks · deep links · AI · 320–1366 · axe");
  } finally { await browser.close(); }
})().catch(err => {console.error(err); process.exitCode = 1;});
