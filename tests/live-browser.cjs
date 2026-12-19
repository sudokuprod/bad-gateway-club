// Intercept every request before it reaches a socket. No listener or container.
const assert = require("node:assert/strict");
const path = require("node:path");

module.exports = async function testLive(browser, controls) {
  const page = await browser.newPage({viewport: {width: 1366, height: 900}, colorScheme: "light"});
  const {click, text, fit, shot, audit} = await controls(page);
  page.setDefaultTimeout(4500);
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const origin = "http://127.0.0.1:49152";
  const token = "d".repeat(32);
  const url = origin + "/#live=" + token;
  const event = (second, kind, text) => ({at: "2026-12-16T12:23:" + String(second).padStart(2, "0") + "Z", kind, text});
  const first = {case: "checkout", session: "night-2", timeline: [], latest: null, status: "open"};
  const events = [
    event(1, "start", "Checkout returns 502"),
    event(2, "probe", "GET :8080/orders · HTTP 502"),
    event(5, "probe", "GET :8080/health · HTTP 200"),
    event(7, "note", "Note added"),
    event(9, "check", "GET /orders via :8080 · 502 · 0/5 orders verified")
  ];
  const failed = {case: "checkout", checkedAt: events.at(-1).at, passed: false,
    checks: [{name:"Customer request", ok:false, detail:"GET /orders via :8080 · 502"},
      {name:"Diagnostic", ok:false, detail:"Synthetic diagnostic detail"}]};
  const restored = {...failed, checkedAt: event(12).at, passed: true,
    checks: [{name:"Customer request", ok:true, detail:"GET /orders via :8080 · 200"},
      {name:"Saved route", ok:true, detail:"Route matches the service"},
      {name:"Service path", ok:true, detail:"Both services running"},
      {name:"Order integrity", ok:true, detail:"5/5 created and read back with distinct payloads"},
      {name:"Cold start", ok:true, detail:"Fresh proxy and service confirmed"}]};
  let state = first, requests = 0, pending = 0, mode = "ok";
  await page.route("**/*", async route => {
    const req = route.request();
    const resource = req.url().slice(origin.length);
    if (!req.url().startsWith(origin + "/") || req.method() !== "GET") {
      errors.push("Off-desk request or non-GET");
      return route.abort();
    }
    const headers = await req.allHeaders();
    if (headers.referer) errors.push("Unexpected referer");
    if (resource !== "/state") {
      if (headers.authorization) errors.push("Credentials on a public asset");
      if (!["/", "/training.js", "/desk.js", "/desk.css", "/data.js", "/locale.js", "/ru.js",
            "/fonts/sofia-sans-extra-condensed-latin.v1.woff2", "/fonts/sofia-sans-extra-condensed-cyrillic.v1.woff2",
            "/fonts/onest-latin.v1.woff2", "/fonts/onest-cyrillic.v1.woff2"].includes(resource)) {
        errors.push("Unexpected asset");
        return route.abort();
      }
      return route.fulfill({path:path.join(__dirname, "../web", resource === "/" ? "index.html" : resource),
        headers: {"Referrer-Policy": "no-referrer", "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; font-src 'self'"}});
    }
    if (headers.authorization !== "Bearer " + token) errors.push("Missing credentials");
    requests++;
    if (++pending > 1) errors.push("Overlapping polls");
    try {
      if (mode === "slow") await new Promise(resolve => setTimeout(resolve, 1200));
      if (mode === "offline") return await route.abort("connectionrefused");
      return await route.fulfill({json:state});
    } finally { pending--; }
  });
  const wait = (selector, value) => page.waitForFunction(([selector, value]) =>
    document.querySelector(selector).textContent.includes(value), [selector, value]);
  await page.goto(url + "bad");
  await wait("#connection", "Invalid link");
  assert.equal(requests, 0);
  mode = "slow";
  await page.goto(url);
  await wait("#connection", "Connecting");
  assert(!await page.locator(".sheet").isVisible());
  await wait("#connection", "Live");
  mode = "ok";
  await wait("#verdict", "Awaiting check");
  assert(!await page.locator("table").isVisible());
  assert(!await page.locator("#import").isVisible());
  assert(!await page.locator("#practice").isVisible());
  assert.equal(await page.locator("#activity li").count(), 0);
  await shot("live-first");
  await audit("live-first");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  assert(await page.locator("#title").evaluate(el => el === document.activeElement));
  assert.equal(page.url(), url);
  state = {...first, timeline:events, latest:failed};
  await wait("#verdict", "Open");
  await wait("#source", "12:23:09 UTC");
  const visible = await page.locator("body").innerText();
  assert(!/Recorded Linux session|Sample run|Synthetic diagnostic|orders.local|9210/.test(visible));
  assert.equal(await page.locator("#activity li").count(), events.length);
  assert.match(await text("#activity li:first-child"), /0\/5 orders/);
  await shot("live-open");
  await click("#evidence");
  await click("#hint");
  await click("#more");
  state = {...state, timeline:[...events, event(10, "probe", "<img src=x> synthetic")]};
  await wait("#activity", "<img");
  assert.equal(await page.locator("#activity img").count(), 0);
  assert.equal(await page.locator("#hints li").count(), 2);
  assert.equal(await page.locator("#checks tr").count(), 2);
  await click("#hint");
  await click("#theme");
  const recovered = {...first, status:"restored", latest:restored, timeline:[...events,
    event(10, "edit", "proxy.conf"), event(11, "reload", "proxy"),
    event(12, "restored", "GET /orders via :8080 · 200 · 5/5 orders verified · Cold start passed")]};
  state = {...recovered, status:"open", latest:{...restored, passed:false,
    checks:restored.checks.map(row => row.name === "Cold start" ? {...row, ok:false, detail:"Cold boot failed"} : row)}};
  await wait("#checks", "Cold start");
  assert.equal(await page.locator('#reader-criteria [data-outcome="pass"]').count(), 2);
  assert.equal(await page.locator('#reader-criteria [data-outcome="fail"]').count(), 1);
  state = recovered;
  await wait("#title", "Checkout restored");
  assert.equal(await page.locator('#reader-criteria [data-outcome="pass"]').count(), 3);
  await wait("#verdict", "All passed");
  assert.equal(await text("#probe"), "review");
  await shot("live-recovered");
  await audit("live-recovered");
  for (const [status, label] of [["checking","Checking"], ["error","Check unavailable"]]) {
    state = {...state, status};
    await wait("#verdict", label);
    assert(!/restored|502/.test(await text("#title")));
    assert.match(await text("#source"), /Previous result/);
    assert.equal(await page.locator("#reader-criteria [data-outcome]").count(), 0);
  }
  state = {...first, status:"checking", timeline:events};
  await wait("#verdict", "Checking");
  assert(!await page.locator("table").isVisible());
  state = {...first, status:"error"};
  await wait("#connection", "Lab unavailable");
  assert(!await page.locator("table").isVisible());
  state = {...first, timeline:events, latest:failed};
  await wait("#verdict", "Open");
  await page.setViewportSize({width:390,height:844});
  await shot("live-mobile");
  await click("[data-jump=feed-title]");
  assert.equal(await page.evaluate(() => document.activeElement.id), "feed-title");
  await click("#feed .return");
  await click("[data-jump=result]");
  assert.equal(await page.evaluate(() => document.activeElement.id), "result");
  state = {...state, timeline:Array.from({length:60}, (_, i) => event(i, "note", "Синтетическое наблюдение ".repeat(5)))};
  await wait("#activity", "Синтетическое");
  await page.locator("#activity").evaluate(el => {el.scrollTop = 500;});
  await page.locator("#latest").waitFor();
  state = {...state, timeline:[...state.timeline.slice(1), event(1,"probe","New probe")]};
  await wait("#activity li:first-child", "New probe");
  assert(await page.locator("#activity").evaluate(el => el.scrollTop > 500));
  await click("#latest");
  assert.equal(await page.locator("#activity").evaluate(el => el.scrollTop), 0);
  for (const width of [1050, 946, 840, 620, 320]) {
    await page.setViewportSize({width,height:844});
    await fit();
  }
  await page.evaluate(() => {document.documentElement.style.fontSize = "125%";});
  await fit();
  await audit("live-small");
  mode = "offline";
  await wait("#connection", "Disconnected");
  await fit();
  assert.match(await text("#resume"), /^\.\/bgc shell checkout --watch --session night-2$/);
  assert.match(await text("#source"), /Previous result/);
  const count = requests;
  await page.waitForTimeout(1000);
  assert.equal(count, requests);
  mode = "ok";
  state = recovered;
  await click("#reconnect");
  await wait("#connection", "Live");
  await wait("#title", "Checkout restored");
  state = {...state, latest:{...restored, case:"rates"}};
  await wait("#connection", "Disconnected");
  assert(!/restored|502/.test(await text("#title")));
  await page.evaluate(() => {document.documentElement.style.fontSize = "";});
  await page.setViewportSize({width:1200,height:900});
  await shot("live-offline");
  await audit("live-offline");
  assert.deepEqual(errors, []);
  await page.close();
  console.log("PASS read-only local desk, no sample fallback, isolated polling, activity, retained position, checking, error, reconnect");
};
