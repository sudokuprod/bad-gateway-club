// Run from chooser.cjs on the fresh Prices desk, in guided mode and Russian.
"use strict";
const assert = require("node:assert/strict");

module.exports = async function mentor(page) {
  const button = id => page.locator("#step-" + id);
  const next = () => button("next").click();
  const topic = name => page.locator('#step-topics [data-topic="' + name + '"]');

  // Read tea, skip the suggested write, then visit the second GET. A redacted
  // route alone cannot tell these two readings apart.
  await button("command").click();
  await page.keyboard.press("Enter");
  await page.locator("#activity [data-kind=probe]").first().waitFor();
  await next();
  await next();
  assert.match(await button("command").innerText(), /GET 8080\/prices\/tea/);
  assert.doesNotMatch(await button("response").innerText(), /HTTP/);
  await next();
  await next();
  assert.equal(await button("command").locator("code").innerText(), "check");
  assert(!await page.locator("#hint").isVisible());
  assert(!await page.locator(".guidance").isVisible());
  await button("explain").click();
  assert.equal(await page.locator("#step-topics button").count(), 3);
  assert.equal(await topic("tool").getAttribute("aria-pressed"), "true");
  assert.equal(await button("clue").locator("code").innerText(), "edit demo.conf");
  await topic("change").click();
  assert.match(await button("clue").innerText(), /logs/);
  await topic("check").click();
  assert.match(await button("clue").innerText(), /cache_hits/);
  assert.doesNotMatch(await button("clue").innerText(), /prices\.conf|reload prices/);

  await page.locator("[data-lang=en]").click();
  assert.equal(await topic("check").getAttribute("aria-pressed"), "true");
  assert.doesNotMatch(await button("clue").innerText(), /[а-яё]/i);
  await button("fold").focus();
  await page.keyboard.press("Enter");
  assert(!await button("details").isVisible());
  assert(await button("title").isVisible());
  await page.keyboard.press("Enter");
  assert(await button("clue").isVisible());
  const pin = button("pin").locator("input");
  const input = page.locator("#terminal textarea");
  await pin.check();
  await input.focus();
  assert(await button("clue").isVisible());
  await pin.uncheck();
  await input.focus();
  assert(!await button("clue").isVisible());
  await page.locator("[data-lang=ru]").click();
  assert.equal(await page.locator("#activity [data-kind=probe]").count(), 1);
  assert.equal(await page.locator("#activity [data-kind=check]").count(), 0);
  assert.equal(await page.locator("#activity [data-kind=edit]").count(), 0);
  await next();
  assert(!await button("clue").isVisible());
  assert.doesNotMatch(await button("response").innerText(), /HTTP/);
};
