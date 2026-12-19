// Disabled controls are skipped by many automated accessibility checks.
"use strict";
const assert = require("node:assert/strict");
async function contrast(page) {
  const values = await page.locator(".review-edits button").evaluateAll(nodes => {
    function luminance(rgb) {
      const [r,g,b] = rgb.match(/\d+/g).slice(0,3).map(v=>Number(v)/255)
        .map(n=>n<=.04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
      return r*.2126 + g*.7152 + b*.0722;
    }
    return nodes.map(el=>{
      const css = getComputedStyle(el);
      const l = [css.color,css.backgroundColor].map(luminance).sort((a,b)=>a-b);
      return (l[1]+.05)/(l[0]+.05);
    });
  });
  assert.equal(values.length,3);
  assert(values.every(n=>n>=4.5), "Review controls below 4.5:1");
  return values.map(n=>n.toFixed(2));
}

module.exports = async function review(page,check) {
  const click = q => page.locator(q).click();
  const open = async () => {
    await click("[data-mode=review]");
    assert.equal(await page.locator("#review-topic").inputValue(),"modelgate");
    assert.equal(await page.locator("#review-topic option").count(),7);
    await require("./select-field.cjs")(page,"#review-topic");
    assert(await page.locator("#compare-revision").isDisabled());
  };
  await page.setViewportSize({width:1440,height:940});
  await click("[data-case=copilot]");
  await open();
  const light=await contrast(page);
  await check("review-light");
  await page.keyboard.press("Escape");
  await click("#theme");
  await click("[data-lang=en]");
  await open();
  await check("review-en");
  await page.locator("#review-topic").focus();
  await page.keyboard.press("i");
  assert.equal(await page.locator("#review-topic").inputValue(), "queue");
  await page.keyboard.press("Escape");
  await click("[data-lang=ru]");
  await open();
  const dark=await contrast(page);
  await check("review-dark");
  await page.emulateMedia({forcedColors:"active"});
  assert(await page.locator("#review-topic").evaluate(el =>
    getComputedStyle(el).appearance === "auto" && getComputedStyle(el.nextElementSibling).display === "none"));
  await page.emulateMedia({forcedColors:"none"});
  for (const id of ["quality","quality","decide"]) await click("[data-event="+id+"]");
  await check("review-active");
  const ready=await contrast(page);
  await click("#compare-revision");
  assert.match(await page.locator(".study-review h3").innerText(),/сократите/i);
  await page.locator(".review-sequence button").nth(1).click();
  assert.equal(await page.locator(".study-review [data-step]").count(),0);
  await click("#compare-revision");
  assert.equal(await page.locator(".different").count(),2);
  assert.match(await page.locator(".study-review h3").innerText(),/минимальн/i);
  await check("review-ai");
  await click('[data-step="0"]');
  assert.equal(await page.locator(".different").count(),0);
  assert.match(await page.locator(".study-review > p").innerText(),/совпадают/);
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator(".different").count(),2);
  assert.match(await page.locator(".study-review > p").innerText(),/EN/);
  await page.setViewportSize({width:360,height:800});
  await page.evaluate(()=>document.documentElement.style.fontSize="115%");
  await check("review-ai-small");
  await page.locator("#review-topic").scrollIntoViewIfNeeded();
  await require("./select-field.cjs")(page,"#review-topic");
  await page.evaluate(()=>document.documentElement.style.removeProperty("font-size"));
  await page.setViewportSize({width:1366,height:768});
  await click(".study-review .study-primary");
  assert.equal(await page.locator("[data-revision=B]").getAttribute("aria-pressed"),"true");
  assert(await page.locator("#compare-revision").isDisabled());
  await page.keyboard.press("Escape");
  await click("#theme");
  await page.reload();
  await page.locator("#begin-lab:enabled").waitFor();
  await page.selectOption("#path-compact", "ai");
  await open();
  await click(".review-brief > button");
  assert.match(await page.locator(".study-review h3").innerText(),/минимальн/i);
  await page.selectOption("#review-topic","queue");
  for (const id of ["submit","claim","crash"]) await click("[data-event="+id+"]");
  await click("#compare-revision");
  await page.getByRole("button",{name:/Linux · papers/}).click();
  assert.equal(await page.locator("[data-case=papers]").getAttribute("aria-pressed"),"true");
  await page.setViewportSize({width:320,height:680});
  console.log("PASS review controls · light",light,"dark",dark,"enabled",ready,"· AI, steps, minimality, reload, keyboard");
};
