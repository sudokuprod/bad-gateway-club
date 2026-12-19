"use strict";

// Only the interactive desk loads these inspectors. Measurements arrive over
// the existing read-only channel. A button can prefill a fixed probe, never submit it.
window.bgcExperiments = (() => {
  const local = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const node = (tag, cls, label) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (label !== undefined) n.textContent = label;
    return n;
  };
  const block = cls => node("div", cls);
  const control = (label, action, cls) => {
    const result = node("button", cls, label);
    result.type = "button";
    result.onclick = action;
    return result;
  };
  const note = text => node("p", "exp-note", text);
  const time = us => (us / 1000).toFixed(2) + local(" ms", " мс");
  const index = i => String(i + 1).padStart(2, "0");
  const phases = [["Warm-up", "Разогрев"], ["Burst", "Всплеск"], ["Recovery", "Возврат"]];
  const scenarios = {
    candidate:["Release sample", "Выборка релиза"], quality:["Quality", "Качество"],
    cost:["Cost", "Стоимость"], mismatch:["Sample IDs", "Состав выборки"],
    burst:["Surge", "Наплыв запросов"], healthy:["Control", "Контроль"],
    boundary:["Boundary", "Граница допуска"]
  };
  const signal = value => value ? "good" : "bad";
  let selected, scenario, last, key, profile;
  const references = new Map();
  function remember(data) {
    if (data?.state !== 1 || !data.elapsedUs || !Object.hasOwn(window.bgcWatch.profiles,data.profile)) return;
    if (!references.has(data.profile)) references.set(data.profile, {
      at:data.at, passed:data.passed, p95:data.p95, elapsedUs:data.elapsedUs
    });
  }
  function clear() {
    references.clear();
    profile = "burst";
    selected = 0;
    scenario = "candidate";
    last = key = null;
  }
  clear();

  function pair(label, value, cls) {
    const box = block("exp-pair");
    box.append(node("span", "", label), node("strong", cls, value));
    return box;
  }
  function line(label, value, detail, cls) {
    const row = block("exp-line");
    row.append(node("span", "", label), node("b", cls, value), node("span", "", detail));
    return row;
  }

  function tools(gate, insert) {
    const form = block("exp-tools");
    const cmd = node("code", "exp-cmd");
    const action = control(local("Insert", "Вставить"), () => insert(cmd.textContent), "exp-prefill");
    action.disabled = !insert;
    action.id = "exp-prefill";
    action.setAttribute("aria-label",local("Insert into Bash without running", "Вставить в Bash без запуска"));
    if (gate) {
      const field = node("select", "exp-scenario");
      field.setAttribute("aria-label",local("Replay scenario", "Условия повтора"));
      for (const [id,label] of Object.entries(scenarios)) field.add(new Option(local(...label), id));
      field.value = scenario;
      field.onchange = () => {
        scenario = field.value;
        cmd.textContent = "http POST 8080/modelgate '" + JSON.stringify({id:"trial",state:scenario}) + "'";
      };
      field.onchange();
      form.append(selectField(field));
    } else {
      const field = node("select","exp-scenario");
      field.id="wave-profile";
      field.setAttribute("aria-label",local("Load profile","Профиль нагрузки"));
      for (const [id,label] of Object.entries(window.bgcWatch.profiles)) field.add(new Option(local(...label),id));
      field.value=profile;
      field.onchange=()=>{
        profile=field.value;
        cmd.textContent=profile==="burst" ? "wave" : "wave "+profile;
      };
      field.onchange();
      form.append(selectField(field));
    }
    form.append(cmd, action);
    return form;
  }

  function throughput(view,data) {
    const {speed,rate,profiles}=window.bgcWatch;
    const ref=references.get(data.profile);
    const card=block("exp-rate");
    const redraw=()=>{
      const first=references.get(data.profile);
      const label=local(...profiles[data.profile]);
      const at = row=>new Date(row.at/1000).toISOString().slice(11,19);
      card.replaceChildren(node("strong","",label+" · "+speed(data)));
      if (first && first.at!==data.at) {
        const delta=rate(data)-rate(first);
        card.append(note(local("Baseline ","До ")+at(first)+" → "+at(data)+" UTC"),
          note(speed(first)+" → "+speed(data)+" · Δ "+(delta>0?"+":"")+delta.toFixed(2)),
          note("p95 "+time(first.p95)+" → "+time(data.p95)+" · "+first.passed+" → "+data.passed+"/12"));
      } else {
        card.append(note(local("Repeat this profile to compare throughput. Elapsed time includes pacing.",
          "Повторите этот профиль для сравнения. Время включает паузы между заказами.")));
      }
      const pin=control(local("Use as baseline","Взять за основу"),()=>{
        references.delete(data.profile);
        remember(data); redraw();
        card.querySelector("strong").focus();
      },"exp-reset");
      pin.disabled=first?.at===data.at;
      if (!pin.disabled) card.append(pin);
      card.querySelector("strong").tabIndex=-1;
    };
    if (!ref) remember(data);
    redraw();
    view.append(card);
  }

  function orders(view, data) {
    const rows = data?.rows || [];
    const complete = data?.state === 1;
    const parts = !data || data.profile==="burst" ? phases :
      [["Start","Начало"],["Middle","Середина"],["Finish","Конец"]];
    const hero = block("exp-display");
    const head = block("exp-head");
    const title = !data ? local("Ready for 12 orders", "Проба на 12 заказов") :
      complete ? local("Confirmed", "Подтверждено") :
      data.state === 0 ? local("Running", "Идёт проба") : local("Interrupted", "Прервано");
    head.append(pair(title, data ? data.passed + "/" + (complete ? 12 : rows.length || "–") : "2 + 8 + 2"),
      pair(local("p95 per pair", "p95 пары"), data?.p95 == null ? "—" : time(data.p95)));
    hero.append(head);
    const chart = block("exp-chart");
    const buttons = [];
    const max = Math.max(1, ...rows.map(row => row.postUs + row.getUs));
    const labels = block("exp-axis");
    const detail = block("exp-inspector");
    const hint = note(local("Choose an order. Bar height shows the total time for its write and read.",
      "Выберите заказ. Высота столбца показывает общее время записи и чтения."));
    function inspect(i) {
      selected = i;
      const row = rows[i];
      buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === selected)));
      if (!row) return;
      const id = local("Order ", "Заказ ") + index(i) + " · " + local(...parts[row.phase]);
      const http = code => code ? String(code) : local("No reply", "Нет ответа");
      const heading = block("exp-head");
      heading.append(node("strong", "", id), node("b",signal(row.ack && row.match),time(row.postUs + row.getUs)));
      detail.replaceChildren(heading);
      for (const [method, code, us, ok] of [["POST",row.post,row.postUs,row.ack],["GET",row.get,row.getUs,row.match]]) {
        detail.append(line(method, (ok ? "✓ " : "× ") + http(code), time(us), signal(ok)));
      }
      const message = row.ack ?
        (row.match ? local("The order matches the write.", "Получили тот же заказ, который отправили.") :
          local("Write confirmed. Read-back did not match.", "Запись подтверждена. Чтение не вернуло тот же заказ.")) :
        (row.match ? local("The order exists despite a missing acknowledgement.", "Заказ найден, хотя запись не подтверждена.") :
          local("Neither response confirms this order.", "Ни один ответ не подтвердил заказ."));
      detail.append(note(message));
    }
    for (let i=0; i<12; i++) {
      const row = rows[i];
      const b = control("", () => inspect(i), "exp-bar");
      b.disabled = !row;
      b.dataset.n = i;
      const name = local("Order ", "Заказ ") + index(i);
      if (row) {
        b.dataset.result = signal(row.ack && row.match);
        b.setAttribute("aria-label", name + ", POST " + row.post + ", GET " + row.get + ", " + time(row.postUs + row.getUs));
        const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
        svg.setAttribute("viewBox","0 0 16 60");
        svg.setAttribute("preserveAspectRatio","none");
        svg.setAttribute("aria-hidden","true");
        const rect = document.createElementNS(svg.namespaceURI,"rect");
        const h = Math.max(3, (row.postUs + row.getUs) / max * 58);
        for (const [k,v] of Object.entries({x:1,y:60-h,width:14,height:h,rx:1.6})) rect.setAttribute(k, v);
        svg.append(rect);
        b.append(svg);
      } else b.setAttribute("aria-label", name);
      b.append(node("span","",row ? row.ack && row.match ? "✓" : "×" : "·"));
      buttons.push(b);
      chart.append(b);
    }
    for (const names of parts) labels.append(node("span","",local(...names)));
    hero.append(chart, labels);
    view.append(hero);
    if (complete && data.elapsedUs) throughput(view,data);
    if (rows.length) {
      inspect(Math.min(selected,rows.length-1));
      view.append(detail, hint);
    } else {
      view.append(note(local("Write and read 12 synthetic orders through :8080. Burst uses 2 + 8 + 2. Steady waits 250 ms. Ramp shortens waits from 500 to 25 ms.",
        "Запишите и прочитайте 12 учебных заказов через :8080. Всплеск — 2 + 8 + 2. Ровно — паузы по 250 мс. Разгон — от 500 до 25 мс.")));
    }
  }

  function rollout(view, data) {
    if (!data) {
      const hero = block("exp-display");
      const intro = block("exp-head");
      intro.append(pair(local("Baseline", "Эталон"),"v1"), node("b","exp-arrow","→"),pair(local("Canary","Пробный релиз"),"v2"));
      hero.append(intro);
      view.append(hero,note(local("Choose a replay. Compare each language against v1, then follow the requests still in flight when traffic switches.",
        "Выберите условия повтора. Сравните результаты по языкам с v1 и проследите судьбу запросов при переключении трафика.")));
      return;
    }
    const hero = block("exp-display");
    const head = block("exp-head");
    const decisions = {observe:["Observing","Наблюдение"],promote:["Promoted","Выпущена"],rollback:["Rolled back","Откат"]};
    head.append(pair(local(...scenarios[data.state]),local(...decisions[data.decision])),
      pair(local("Active","В работе"),data.active));
    hero.append(head);
    const table = node("table","exp-table");
    const tr = table.createTHead().insertRow();
    for (const h of [local("Group","Группа"),local("Correct","Верно"),local("Mean cost","Ср. цена")]) {
      const cell = node("th","",h);
      cell.scope = "col";
      tr.append(cell);
    }
    const body = table.createTBody();
    for (const code of ["en","ru"]) {
      const {baseline:a,candidate:b} = data.slices[code];
      const r = body.insertRow();
      const label = node("th","",code.toUpperCase());
      label.scope = "row";
      r.append(label);
      for (const [v,w,sign] of [[a[0],b[0],1],[a[2],b[2],-1]]) {
        const unit = sign === 1 ? "/4" : "";
        const cell = r.insertCell();
        const value = node("b",v===w ? "" : signal((w-v)*sign>0), w+unit);
        cell.append(v+unit+" → ", value);
      }
    }
    view.append(hero,table);
    view.append(note(data.paired ? local("v1 → v2 · Same examples. Cost in millionths of a credit.", "v1 → v2 · Те же примеры. Цена в миллионных долях единицы.") :
      local("Sample IDs differ. These results are not directly comparable.", "Состав выборки изменился. Напрямую сравнивать результаты нельзя.")));
    const queue = block("exp-flow");
    const route = block("exp-head");
    const [total,waiting,once] = data.flow.reduce(([n,p,d],[q,one,two]) =>
      [n+1,p+q,d+Number(one+two===1 && !q)], [0,0,0]);
    route.append(node("strong","",local("Requests","Запросы")),node("span","",local("In queue ","В очереди ")+waiting));
    const slots = block("exp-slots");
    for (const [i,[q,a,b]] of data.flow.entries()) {
      const bad = q+a+b !== 1;
      const slot = block("exp-slot");
      const status = bad ? (q+a+b ? local("Twice","Дубль") : local("Lost","Потеря")) : q ? "…" : a ? "v1" : "v2";
      slot.dataset.issue = String(bad);
      slot.append(node("small","","#"+index(i)),node("strong","",status));
      if (q && !bad) slot.setAttribute("aria-label",local("Queued","В очереди"));
      slots.append(slot);
    }
    queue.append(route,slots,note(local("Completed once · ","Выполнено один раз · ")+once+"/"+total));
    view.append(queue);
  }

  function paint(pane, gate, data, insert, reset) {
    const signature = JSON.stringify(data || null);
    if (!reset && key === signature) return;
    if (!gate && data?.at !== last?.at) selected = 0;
    last = data;
    key = signature;
    let section = pane.querySelector(".exp-body");
    if (!section) {
      section = block("exp-body");
      pane.append(section,tools(gate,insert),note(local("Press Enter in Bash. Repeat the probe after each change.",
        "Нажмите Enter в Bash. После правки повторите пробу.")));
    }
    const focus = section.contains(document.activeElement) ? document.activeElement.dataset.n : null;
    const top = pane.scrollTop;
    section.replaceChildren();
    if (gate) rollout(section,data);
    else orders(section,data);
    if (focus !== null) section.querySelector('[data-n="'+focus+'"]')?.focus({preventScroll:true});
    pane.scrollTop = top;
  }
  return {paint, clear, remember};
})();
