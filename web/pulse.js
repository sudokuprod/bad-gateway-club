"use strict";

// Passive desk extensions. Reuse the authorised /state response; no new requests,
// command capture, command injection or persistence of the learner's observations.
window.bgcPulse = (() => {
  const local = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const get = selector => document.querySelector(selector);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (cls, label, action) => {
    const b = el("button", cls, label);
    b.type = "button";
    b.onclick = action;
    return b;
  };
  const stamp = at => new Date(Math.floor(at / 1000)).toISOString().slice(11, 23);
  const duration = us => us == null ? "—" : us < 1000 ? us + local(" μs", " мкс") :
    (us / 1000).toFixed(2) + local(" ms", " мс");
  const reply = row => row.code ? "HTTP " + row.code : local("No reply", "Нет ответа");
  const result = row => !row.code || row.code >= 400 ? "bad" : "ok";
  const texts = {
    shift: ["Shift", "Смена"],
    metrics: ["Metrics", "Метрики"],
    topology: ["Map", "Схема"],
    logs: ["Logs", "Логи"]
  };
  let rail, tabs, pane, state, sample, previous, cpu, offline = false, logFilter, logList;
  let mode = "shift", dirty = true, search = "", selected = [], lastLogs;
  const comparable = e => ["probe", "check", "restored"].includes(e.kind);
  let compareEvents, pinned = [], lastEvents;
  let baseline, mapOrigin, experiment, insert;
  const logsKey = row => [row.at, row.role, row.method, row.path, row.us].join("|");

  function select(key, focus = false) {
    if (mode !== key) dirty = true;
    mode = key;
    rail.dataset.pulse = key;
    for (const b of tabs.children) {
      b.setAttribute("aria-pressed", String(b.dataset.view === key));
      b.textContent = local(...texts[b.dataset.view]);
      if (focus && b.dataset.view === key) b.focus({preventScroll: true});
    }
    tabs.setAttribute("aria-label", local("Investigation views", "Виды диагностики"));
    compareEvents.textContent = local("Compare", "Сравнить");
    compareEvents.setAttribute("aria-label", local("Compare shift events", "Сравнить события смены"));
    pane.hidden = key === "shift";
    paint();
  }

  function syncExperiment() {
    const gate = state.case === "modelgate";
    const replay = typeof MATERIALS!=="undefined" && MATERIALS.SNAPSHOTS?.[state.case];
    experiment.hidden = !window.bgcExperiments || (!replay && !gate && state.case !== "checkout");
    texts.experiment = replay ? ["Study","Разбор"] : gate ? ["Rollout", "Релиз"] : ["Load", "Нагрузка"];
    experiment.textContent = local(...texts.experiment);
    experiment.dataset.ready = String(Boolean(sample?.release || sample?.wave));
    if (experiment.hidden && mode === "experiment") mode = "shift";
  }

  function mount() {
    rail = get(".rail");
    if (!rail) return;
    tabs = el("div", "pulse-tabs");
    tabs.setAttribute("role", "group");
    for (const key of ["shift", "metrics", "topology", "logs"]) {
      const b = button("", "", () => select(key));
      b.dataset.view = key;
      tabs.append(b);
    }
    experiment = button("experiment-tab", "", () => select("experiment"));
    experiment.dataset.view = "experiment";
    tabs.append(experiment);
    syncExperiment();
    pane = el("section", "pulse-panel");
    pane.tabIndex = 0;
    pane.setAttribute("aria-labelledby", "pulse-title");
    rail.prepend(tabs);
    rail.append(pane);
    compareEvents = button("pulse-compare", "", () => {
      select("events");
      pane.focus({preventScroll: true});
    });
    get(".feed-heading").append(compareEvents);
    for (const jump of document.querySelectorAll('[data-jump="feed-title"], [data-jump="result"]')) {
      jump.addEventListener("click", () => select("shift"), {capture: true});
    }
    window.addEventListener("languagechange", () => {
      dirty = true;
      select(mode);
    });
    select(mode);
  }

  function begin(en, ru) {
    const title = el("h2", "", local(en, ru));
    title.id = "pulse-title";
    const clock = el("span", "pulse-clock");
    clock.id = "pulse-clock";
    const row = el("div", "pulse-head");
    row.append(title, clock);
    pane.replaceChildren(row);
    pane.scrollTop = 0;
  }

  function metric(label, value, cls) {
    const row = el("div");
    row.append(el("dt", "", label), el("dd", cls, value));
    return row;
  }

  function histogram() {
    const svg = (name, attrs) => {
      const g = document.createElementNS("http://www.w3.org/2000/svg", name);
      for (const [k,v] of Object.entries(attrs)) g.setAttribute(k, v);
      return g;
    };
    const max = Math.max(1, ...sample.bins.map(([a, b]) => a + b));
    const graph = svg("svg", {viewBox:"0 0 300 78", "aria-hidden":true});
    for (const y of [2, 39, 76]) {
      graph.append(svg("line", {x1:0, y1:y, x2:300, y2:y, class:"pulse-rule"}));
    }
    sample.bins.forEach(([ok, err], i) => {
      const h = ok * 74 / max;
      const f = err * 74 / max;
      for (const [height, y, cls] of [[h, 76-h, "pulse-ok"], [f, 76-h-f, "pulse-bad"]]) {
        if (height) graph.append(svg("rect", {x:i*10+1, y, width:8, height, class:cls}));
      }
    });
    const text = local("Peak ", "Пик ") + (sample.total ? max : 0) + local(" req/s", " запр/с");
    const scale = el("div", "pulse-axis");
    scale.append(el("span", "", local("−30 s", "−30 с")), el("span", "", text),
      el("span", "", local("Now", "Сейчас")));
    const chart = el("figure", "pulse-chart");
    const legend = el("figcaption");
    legend.append(el("strong", "pulse-ok", local("Success", "Успешные")),
      el("strong", "pulse-bad", local("Errors", "Ошибки")));
    const marks = new Map();
    const kinds = {edit:["Edit","Правка"],reload:["Reload","Применение"],check:["Failed check","Сбой"],
      restored:["Restored","Восстановлено"],error:["No result","Нет замера"]};
    for (const event of state.timeline) {
      if (!Object.hasOwn(kinds,event.kind)) continue;
      const ago = Math.floor((sample.at - Date.parse(event.at)*1000)/1000000);
      if (!(ago>=0 && ago<30)) continue;
      const i=29-ago;
      if (!marks.has(i)) marks.set(i,new Set());
      marks.get(i).add(local(...kinds[event.kind]));
    }
    const log=el("div","pulse-marks");
    for (const [i,entries] of [...marks].slice(-5)) {
      const x=i*10+5;
      graph.append(svg("line",{x1:x,x2:x,y1:1,y2:77,class:"pulse-marker"}),
        svg("circle",{cx:x,cy:5,r:3,class:"pulse-marker"}));
      log.append(el("span","",stamp(sample.at-(29-i)*1000000).slice(0,8)+" · "+[...entries].join(" / ")));
    }
    chart.append(legend, graph, scale);
    if (log.childElementCount) chart.append(log);
    return chart;
  }

  // Pin aggregates only. The request ring, terminal and notes stay independent.
  function reading() {
    const {at, total, errors, p95, workers, clipped} = sample;
    return {at, total, errors: total ? errors : null, p95, clipped, cpu,
      rss: workers ? workers[1] / 1024 : null};
  }

  function comparison(now) {
    const table = el("div", "pulse-diff");
    table.setAttribute("role", "table");
    table.setAttribute("aria-label", local("Current minus pinned measurements", "Текущие значения минус закреплённые"));
    const line = (values, header = false) => {
      const row = el("div");
      row.setAttribute("role", "row");
      values.forEach((value, i) => {
        const c = el("span", "", value);
        c.setAttribute("role", header ? "columnheader" : i ? "cell" : "rowheader");
        row.append(c);
      });
      table.append(row);
    };
    line([local("Metric","Метрика"), local("Pinned","Замер"), local("Live","Сейчас"), local("Change","Сдвиг")], true);
    const add = (name, value, places, traffic = false) => {
      const earlier = value(baseline), later = value(now);
      const limited = traffic && (baseline.clipped || now.clipped);
      const missing = earlier == null || later == null;
      const show = n => n == null ? "—" : n.toFixed(places);
      let delta = "—";
      if (!limited && !missing) {
        const n = later - earlier;
        const amount = show(Math.abs(n));
        delta = (Number(amount) ? (n < 0 ? "−" : "+") : "") + amount;
      }
      line([name, show(earlier), show(later), delta]);
    };
    add(local("Req/s","Запр/с"), r => r.total / 30, 2, true);
    add(local("Requests","Запросы"), r => r.total, 0, true);
    add(local("Errors","Ошибки"), r => r.errors, 0, true);
    const millis = Math.max(now.p95 || 0, baseline.p95 || 0) >= 10000;
    add("p95 " + (millis ? local("ms","мс") : local("μs","мкс")),
      r => r.p95 == null ? null : millis ? r.p95 / 1000 : r.p95, millis ? 2 : 0, true);
    add("CPU %", r => r.cpu, 1);
    add(local("RSS MiB","RSS МиБ"), r => r.rss, 1);
    return table;
  }

  function pinSample(clear) {
    baseline = clear ? null : reading();
    const pin = get("#pulse-pin");
    pin.textContent = baseline ? local("Replace", "Обновить замер") : local("Pin sample", "Закрепить замер");
    get("#pulse-unpin").hidden = !baseline;
    const message = get("#pulse-reference");
    message.textContent = baseline ? local("Pinned ", "Замер ") + stamp(baseline.at) + " UTC" :
      local("Sample cleared", "Замер сброшен");
    metrics(false);
    if (clear) pin.focus({preventScroll:true});
  }

  function metrics(reset) {
    if (reset) {
      begin("Traffic", "Трафик");
      const content = el("div");
      content.id = "pulse-meters";
      const actions = el("div", "pulse-tools");
      const pin = button("pulse-set", baseline ? local("Replace", "Обновить замер") :
        local("Pin sample", "Закрепить замер"), () => pinSample(false));
      pin.id = "pulse-pin";
      const clear = button("pulse-clear", local("Clear", "Сбросить"), () => pinSample(true));
      clear.id = "pulse-unpin";
      clear.hidden = !baseline;
      const reference = el("span", "pulse-clock", baseline ?
        local("Pinned ", "Замер ") + stamp(baseline.at) + " UTC" : "");
      reference.id = "pulse-reference";
      reference.setAttribute("role", "status");
      actions.append(reference, pin, clear);
      pane.append(actions, content);
    }
    const {workers, total, errors, clipped, p95, primary} = sample;
    const values = el("dl", "pulse-values");
    const rps = total ? (total / 30).toFixed(2) : "0";
    values.append(
      metric(local("Requests / s", "Запросов в секунду"), (clipped ? "≥ " : "") + rps),
      metric(local("Errors", "Ошибки"), total ? errors + " / " + total : "—", errors ? "bad" : ""),
      metric(local("Processing p95", "Время обработки p95"), duration(p95)),
      metric(local("Worker CPU", "Процессы · CPU"), cpu == null ? "—" : cpu.toFixed(1) + "%"),
      metric(local("Worker RSS", "Процессы · RSS"),
        workers ? (workers[1] / 1024).toFixed(1) + local(" MiB", " МиБ") : "—"));
    const help = el("p", "pulse-help", primary + local(
      " · Last 30 s including checks and health probes. Errors include HTTP 4xx, 5xx and dropped replies. Worker memory includes shared pages.",
      " · Последние 30 с, включая проверки. Ошибки учитывают ответы 4xx, 5xx и обрывы. RSS включает общие страницы процессов."));
    const content = get("#pulse-meters");
    content.replaceChildren(histogram(), baseline ? comparison(reading()) : values);
    if (baseline) {
      const partial = clipped || baseline.clipped;
      const unavailable = !total || !baseline.total || baseline.cpu == null || cpu == null || !workers || baseline.rss == null;
      const notes = [local("CPU change in percentage points.", "Сдвиг CPU в процентных пунктах.")];
      if (sample.at - baseline.at < 30000000) notes.push(local(
        "The 30 s windows overlap.", "Окна по 30 с пересекаются."));
      if (partial) notes.push(local(
        "At least one window reached 1,024 requests. Traffic differences are unavailable.",
        "В одном из окон достигнут лимит в 1024 запроса. Разница по трафику недоступна."));
      if (unavailable) notes.push(local(
        "A dash indicates missing data.", "Прочерк означает, что данных нет."));
      content.append(el("p", "pulse-help pulse-caveat", notes.join(" ")));
    }
    if (!baseline && (clipped || !total)) content.append(el("p", "pulse-caption", clipped ?
      local("High traffic. Only the latest 1,024 requests are included.",
        "Высокая нагрузка. В расчёте только последние 1024 запроса.") :
      local("No requests in this window. Run a probe in Bash.", "Пока нет запросов за 30 с. Отправьте запрос в Bash.")));
    content.append(help);
  }

  function viewLogs(term) {
    mapOrigin = {term, scroll: pane.scrollTop, search};
    search = term;
    select("logs", true);
    logFilter.focus({preventScroll: true});
  }

  function returnToMap() {
    const {term, scroll, search: prior} = mapOrigin;
    mapOrigin = null;
    search = prior;
    select("topology", true);
    pane.scrollTop = scroll;
    const node = Array.from(pane.querySelectorAll(".pulse-node")).find(b => b.dataset.filter === term);
    if (node && !node.disabled) {
      node.focus({preventScroll:true});
      node.scrollIntoView({block:"nearest"});
    } else pane.focus({preventScroll:true});
  }

  function topology(reset) {
    if (reset) {
      begin("Service map", "Схема сервисов");
      const map = el("div", "pulse-map");
      map.id = "pulse-map";
      if (state.flow) {
        const trace = button("pulse-set",local("Trace an order","Путь заказа"),()=>window.bgcModes?.trace());
        trace.id = "pulse-trace";
        pane.append(trace);
      }
      pane.append(map, el("p", "pulse-help", local(
        "Select a node to see its requests. Each route shows its latest reply, including direct checks.",
        "Выберите узел, чтобы увидеть запросы. Для каждого маршрута показан последний ответ с учётом прямых проверок.")));
    }
    const map = get("#pulse-map");
    const explored = state.timeline.some(e => ["probe", "check", "restored"].includes(e.kind));
    const rows = explored ? sample.logs : [];
    const key = JSON.stringify([explored, rows]);
    if (map.dataset.key === key) return;
    map.dataset.key = key;
    const focused = map.contains(document.activeElement) && document.activeElement.dataset.filter;
    const main = sample.primary;
    const node = (name, event, filter) => {
      const b = button("pulse-node", "", () => viewLogs(filter));
      b.dataset.filter = filter;
      if (event) b.dataset.status=result(event);
      b.append(el("strong", "", name));
      if (event) {
        b.append(el("span", result(event), reply(event)),
          el("small", "", event.method + " " + event.path + " · " + stamp(event.at).slice(0, 8)));
      } else {
        b.disabled = true;
        b.append(el("small", "", local("Awaiting a request", "Ожидаем запрос")));
      }
      return b;
    };
    const branch = el("div", "pulse-branch");
    const peers = el("div", "pulse-peers");
    const seen = new Set();
    for (const row of rows) {
      // A route is a family, never a request ID. Keep health results distinct.
      const id = "@" + row.role + " " + row.path;
      if (seen.has(id)) continue;
      seen.add(id);
      if (row.role === main) branch.append(node(row.path, row, id));
      else peers.append(node(row.role, row, id));
    }
    const caller = el("span", "pulse-caller", local("Client", "Клиент"));
    const upstream = el("div", "pulse-upstream");
    upstream.append(caller, node(main, rows.find(r => r.role === main), "@" + main));
    map.replaceChildren(upstream);
    if (branch.children.length) {
      map.append(branch);
    } else {
      map.append(el("p", "pulse-caption", local(
        "Send a request or run check to reveal the observed routes.",
        "Отправьте запрос или выполните check, чтобы увидеть наблюдаемые маршруты.")));
    }
    if (peers.children.length) {
      map.append(el("h3", "pulse-extra", local("Other observed services", "Другие сервисы в журнале")), peers);
    }
    if (focused) {
      const target = Array.from(map.querySelectorAll("button")).find(b => b.dataset.filter === focused);
      (target || pane).focus({preventScroll: true});
    }
  }

  function compare() {
    const box = get("#pulse-pair");
    box.hidden = !selected.length;
    box.replaceChildren();
    if (!selected.length) return;
    const clear = button("pulse-clear", local("Clear", "Очистить"), () => {
      selected = [];
      refreshLogs();
      logFilter.focus({preventScroll:true});
    });
    const info = el("strong", "", selected.length === 2 ?
      local("Compare requests", "Сравнение запросов") : local("Pick a second request", "Выберите второй запрос"));
    box.append(info, clear);
    for (const row of selected) {
      const entry = el("div", "pulse-pin");
      entry.append(el("code", "", stamp(row.at) + " · " + row.role),
        el("code", "", row.method + " " + row.path),
        el("strong", result(row), reply(row) + " · " + duration(row.us)));
      box.append(entry);
    }
  }

  function refreshLogs() {
    const scroll = logList.scrollTop;
    const anchor = scroll > 1 && logList.firstElementChild;
    const before = anchor && anchor.offsetTop;
    const matches = [];
    const terms = search.toLowerCase().trim().split(/\s+/);
    const saved = new Map(Array.from(logList.children).map(n => [n.dataset.key, n]));
    for (const row of sample.logs) {
      const detail = stamp(row.at) + " " + row.role + " " + row.method + " " + row.path + " " + reply(row);
      if (!terms.every(term => term.startsWith("@") ? "@" + row.role === term :
          detail.toLowerCase().includes(term))) continue;
      const key = logsKey(row);
      const isSelected = selected.some(item => logsKey(item) === key);
      let b = saved.get(key);
      if (!b) {
        b = button("pulse-event", "", () => {
          if (selected.some(item => logsKey(item) === key)) {
            selected = selected.filter(item => logsKey(item) !== key);
          } else {
            selected = [...selected.slice(-1), row];
          }
          refreshLogs();
          b.scrollIntoView({block:"nearest"});
        });
        b.dataset.key = key;
        b.append(el("span", "", stamp(row.at) + " · " + row.role),
          el("span", "", duration(row.us)), el("code", "", row.method + " " + row.path),
          el("strong", result(row), reply(row)));
      }
      b.setAttribute("aria-pressed", String(isSelected));
      matches.push(b);
    }
    compare();
    const focused = logList.contains(document.activeElement) && document.activeElement;
    logList.replaceChildren(...matches);
    if (focused) (focused.isConnected ? focused : logFilter).focus({preventScroll: true});
    if (anchor?.isConnected) logList.scrollTop = scroll + anchor.offsetTop - before;
    else if (!scroll) logList.scrollTop = 0;
    if (!matches.length) logList.append(el("p", "pulse-caption", sample.logs.length ?
      local("No matches. Try another filter.", "Совпадений нет. Измените фильтр.") :
      local("No completed calls yet.", "Пока нет завершённых запросов.")));
  }

  function logs(reset) {
    if (reset) {
      begin("Access log", "Журнал HTTP");
      if (mapOrigin) get("#pulse-clock").before(button("pulse-back",
        local("Back to map","К схеме"), returnToMap));
      logFilter = el("input", "pulse-search");
      logFilter.type = "search";
      logFilter.placeholder = local("Filter by role, path or status", "Фильтр по сервису, пути или коду");
      logFilter.setAttribute("aria-label", logFilter.placeholder);
      logFilter.value = search;
      logFilter.oninput = () => {
        search = logFilter.value;
        logList.scrollTop = 0;
        refreshLogs();
      };
      const box = el("div", "pulse-pair");
      box.id = "pulse-pair";
      logList = el("div", "pulse-list");
      logList.setAttribute("role", "group");
      logList.setAttribute("aria-label", local("Request log", "Журнал запросов"));
      const help = el("p", "pulse-help", local(
        "Latest 64 calls, including checks. Select two to compare. Routes omit IDs.",
        "Последние 64 запроса, включая проверки. Выберите два для сравнения. ID скрыты."));
      pane.append(logFilter, box, help, logList);
    }
    const key = JSON.stringify(sample.logs);
    if (reset || key !== lastLogs) refreshLogs();
    lastLogs = key;
  }

  function events(reset) {
    // Whitelist existing redacted observations only. Never copy free text, edited
    // file names, raw commands or private notes into the comparison.
    const rows = state.timeline.filter(comparable);
    const key = JSON.stringify(rows);
    if (!reset && lastEvents === key) return;
    lastEvents = key;
    const caption = row => local(
      {probe:"Probe",check:"Check",restored:"Restored"}[row.kind],
      {probe:"Запрос",check:"Проверка",restored:"Восстановлено"}[row.kind]);
    const entry = (row, slot) => {
      const pair = el("div", "pulse-pin");
      pair.append(el("strong", "", (slot ? slot + " · " : "") + caption(row) + " · " +
        new Date(row.at).toISOString().slice(11,19)), el("code", "", eventText(row.text)));
      return pair;
    };
    if (reset) {
      begin("Compare events", "Сравнение событий");
      const back = button("pulse-clear", local("Back", "Назад"), () => {
        select("shift", true);
        if (!compareEvents.hidden) compareEvents.focus({preventScroll:true});
      });
      get("#pulse-clock").before(back);
      get("#pulse-clock").hidden = true;
      const pair = el("div", "pulse-pair pulse-observations");
      pair.id = "pulse-notes";
      const list = el("div", "pulse-list");
      list.id = "pulse-observations";
      pane.append(el("p", "pulse-help", local(
        "Select two requests or service checks. Times are UTC.",
        "Выберите два запроса или проверки. Время указано в UTC.")), pair, list);
    }
    const pair = get("#pulse-notes");
    const list = get("#pulse-observations");
    const focus = list.contains(document.activeElement) && document.activeElement.dataset.key;
    const buttons = [];
    const seen = new Map();
    for (const row of rows) {
      const id = JSON.stringify([row.at, row.kind, row.text]);
      seen.set(id, (seen.get(id) || 0) + 1);
      const eventId = id + seen.get(id);
      const b = button("pulse-event", "", () => {
        pinned = pinned.some(p => p.eventId === eventId) ?
          pinned.filter(p => p.eventId !== eventId) : [...pinned.slice(-1), {eventId, row}];
        lastEvents = null;
        events(false);
      });
      b.dataset.key = eventId;
      b.setAttribute("aria-pressed", String(pinned.some(p => p.eventId === eventId)));
      b.append(entry(row));
      buttons.push(b);
    }
    pair.hidden = !pinned.length;
    pair.replaceChildren(...pinned.map((p, i) => entry(p.row, i === 0 ? "A" : "B")));
    list.replaceChildren(...buttons.reverse());
    if (focus) (buttons.find(b => b.dataset.key === focus) || pane).focus({preventScroll: true});
  }

  function study(openings) {
    const next = String(state.contrast);
    if (!dirty && get("#case-study")?.dataset.draw===next) return;
    begin("Opening evidence","Исходные данные");
    const study = el("div");
    study.id="case-study";
    study.dataset.draw=next;
    const rows=openings[state.contrast];
    pane.append(study);
    if (!rows) {
      study.append(el("p","pulse-help",local("Make an observation or run check to unlock the original comparison.",
        "Выполните пробу или check, чтобы открыть исходные данные.")));
      return;
    }
    const nav=el("div","case-switch"), work=el("div");
    const views=rows.map(data=>investigation(state.case,data));
    const pick=i=>{
      [...nav.children].forEach((b,k)=>b.setAttribute("aria-pressed",String(k===i)));
      work.replaceChildren(views[i]);
    };
    nav.append(button("",local("Incident","Сбой"),()=>pick(0)),
      button("",local("Control","Контроль"),()=>pick(1)));
    study.append(nav,work,el("p","pulse-help",local(
      "Recorded opening for this variant. Verify your actual repair with check in Bash.",
      "Запись исходного сбоя этого варианта. Проверьте свою правку командой check в Bash.")));
    pick(0);
  }

  function paint() {
    compareEvents.hidden = state.timeline.filter(comparable).length < 2;
    if (mode === "shift") return;
    if (offline || !sample) {
      if (!dirty && pane.dataset.paused === String(offline)) return;
      begin(...(texts[mode] || ["Compare events", "Сравнение событий"]));
      pane.dataset.paused = String(offline);
      pane.append(el("p", "pulse-caption", offline ?
        local("Updates stopped. Reconnect to resume.", "Обновление остановлено. Восстановите соединение.") :
        local("Measurements unavailable. Waiting for the next update.", "Измерения недоступны. Ожидаем обновление.")));
      dirty = false;
      return;
    }
    if (pane.dataset.paused) {
      delete pane.dataset.paused;
      dirty = true;
    }
    if (mode === "experiment") {
      const fixture=typeof MATERIALS!=="undefined" && MATERIALS.SNAPSHOTS?.[state.case];
      if (fixture) {
        study(fixture);
        dirty=false;
        return;
      }
      const gate = state.case === "modelgate";
      if (dirty) {
        begin(...(gate ? ["Model rollout", "Релиз модели"] : ["Order load", "Поток заказов"]));
        const check = button("exp-check", "", () => select("shift", true));
        check.id = "exp-check";
        pane.append(check);
      }
      const check = get("#exp-check");
      check.dataset.status = state.status;
      const title = local("Service check", "Проверка сервиса") + " · " + get("#verdict").textContent + " ↗";
      if (check.textContent !== title) check.textContent = title;
      const reading = gate ? sample.release : sample.wave;
      window.bgcExperiments.paint(pane, gate, reading, insert, dirty);
      get("#pulse-clock").textContent = reading ?
        local("Run · ", "Проба · ") + stamp(reading.at).slice(0, 8) + " UTC" : "";
      dirty = false;
      return;
    }
    ({metrics, topology, logs, events})[mode](dirty);
    get("#pulse-clock").textContent = stamp(sample.at).slice(0, 8) + " UTC";
    dirty = false;
  }

  return {
    update(data, terminal) {
      const switched = state && (state.case !== data.case || state.session !== data.session);
      insert = terminal?.insert;
      if (switched) {
        window.bgcExperiments?.clear();
        baseline = mapOrigin = previous = cpu = null;
        pinned = [];
        selected = [];
        search = "";
        dirty = true;
      }
      state = data;
      offline = false;
      sample = data.pulse;
      if (sample?.wave) window.bgcExperiments?.remember(sample.wave);
      if (sample?.at !== previous?.at) {
        const used = sample?.workers && previous?.workers ? sample.workers[0] - previous.workers[0] : null;
        cpu = used != null && used >= 0 && sample.at > previous.at ?
          100 * used / (sample.at - previous.at) : null;
        previous = sample;
      }
      if (!rail) mount();
      else {
        syncExperiment();
        if (switched) select(mode);
        else paint();
      }
    },
    disconnect() {
      offline = true;
      previous = cpu = null;
      if (rail) paint();
    }
  };
})();
