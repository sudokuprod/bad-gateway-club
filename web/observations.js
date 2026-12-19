"use strict";

// Decode only fixed local recordings. Raw terminal output stays available.
// The release search infers the monotone series from two adjacent measured builds.
function releaseSearch(probes) {
  const values = new Map([[1,"pass"], [12,"fail"], ...probes]);
  const boundary = Math.min(...[...values.keys()].filter(n => values.get(n) === "fail"));
  if (values.get(boundary-1) !== "pass") return null;
  const panel = element("div");
  panel.className = "release-search";
  const lead = caption("strong", bilingual("Find the first failure in four probes",
    "Найдите первую сбойную сборку за четыре пробы"));
  const grid = element("div");
  const prompt = element("p");
  prompt.setAttribute("role", "status");
  const retry = caption("button", bilingual("Start again", "Начать заново"));
  const trail = element("p");
  let low, high, trace;
  const buttons = Array.from({length:12}, (_, i) => {
    const n = i+1, btn = element("button");
    btn.type = "button";
    btn.dataset.build = String(n);
    btn.onclick = () => {
      if (n <= low || n >= high || trace.length === 4) return;
      const passed = n < boundary;
      trace.push([n, passed]);
      if (passed) low = n;
      else high = n;
      redraw();
      const next = buttons.slice(i+1).find(button => !button.disabled) ||
        buttons.slice(0,i).reverse().find(button => !button.disabled);
      (next || retry).focus({preventScroll:true});
    };
    return btn;
  });
  const redraw = () => {
    const solved = high === low+1;
    const locked = solved || trace.length === 4;
    buttons.forEach((btn, i) => {
      const n = i+1;
      const state = n === low ? "pass" : n === high ? "fail" : n < low || n > high ? "past" : "probe";
      btn.disabled = locked || state !== "probe";
      btn.dataset.state = state;
      btn.textContent = n + (state === "pass" ? " ✓" : state === "fail" ? " ×" : "");
      const status = {
        pass:["passed","успех"], fail:["failed","сбой"], past:["excluded","исключена"], probe:["unknown","нет замера"]
      }[state];
      label(btn, () => (isRussian() ? "Сборка " : "Build ") + n + " · " + status[Number(isRussian())], "aria-label");
    });
    retry.hidden = !trace.length;
    trail.hidden = !trace.length;
    trail.textContent = trace.map(([n, pass]) => n + (pass ? " ✓" : " ×")).join("  →  ");
    label(prompt, () => {
      const bounds = isRussian() ? "Прошла " + low + ", упала " + high : "Passed " + low + ", failed " + high;
      const hint = solved ? bilingual("Boundary confirmed", "Граница подтверждена") :
        locked ? bilingual("Out of probes. Try splitting the interval.", "Пробы закончились. Попробуйте делить интервал пополам.") :
        bilingual("Pick a build inside the interval", "Выберите сборку внутри интервала");
      return trace.length + "/4 · " + bounds + ". " + hint();
    });
    panel.dataset.result = solved ? "solved" : locked ? "limit" : "open";
  };
  function reset() {
    low = 1;
    high = 12;
    trace = [];
    redraw();
  }
  retry.onclick = () => { reset(); buttons[1].focus({preventScroll:true}); };
  grid.append(...buttons);
  panel.append(lead, grid, trail, prompt, retry);
  reset();
  return panel;
}

function recordedSignals(id, index, capture) {
  const raw = capture.output[index];
  const list = element("dl");
  list.className = "field-readings";
  const row = (en, ru, value) => {
    const detail = element("dd");
    if (value instanceof Node) detail.append(value);
    else detail.textContent = String(value);
    list.append(caption("dt", bilingual(en, ru)), detail);
  };
  const chain = (labels, special = () => false) => {
    const strip = element("div");
    strip.className = "field-sequence";
    labels.forEach((label, i) => {
      const cell = element("span", String(label));
      if (special(i)) cell.className = "highlight";
      strip.append(cell);
    });
    return strip;
  };
  if (id === "stock" && index === 2) {
    for (const [,pid,port] of raw.matchAll(/(\d+)\s+127\.0\.0\.1:(\d+)/g))
      row("Process " + pid, "Процесс " + pid, "127.0.0.1:" + port);
  } else if (id === "uploads" && index === 3) {
    const match = raw.match(/(?:stall after (\d+) of |rejected body of )(\d+) bytes?/);
    if (match) row("Bytes received", "Получено байтов", (match[1] || match[2]) + " / " + match[2]);
    row("Sample", "Образец", capture.output[0].split("\n")[0]);
    row("Small form", "Короткая форма", capture.output[2].split("\n")[0]);
  } else if (raw.startsWith("HTTP ") && raw.includes("\n{")) {
    let v;
    try { v = JSON.parse(raw.slice(raw.indexOf("\n"))); }
    catch { return null; }
    switch (id) {
      case "oom":
      case "readonly":
      case "tfplan":
      case "slo":
        return investigation(id, v);
      case "regression":
        if (!index) return releaseSearch(v.probes);
        row("Versions probed", "Проверены сборки", chain(v.probes.map(([n]) => n)));
        row("Comparisons", "Сравнений", v.checks + " / 4");
        row("Reported", "В отчёте", v.report.join(" · "));
        break;
      case "pipeline":
        for (const runner of [0,1]) {
          const jobs = v.timeline.filter(j => j[1] === runner);
          row("Runner " + (runner+1), "Исполнитель " + (runner+1),
            jobs.length ? chain(jobs.map(([task, , start, end]) => task+" "+start+"–"+end)) : "—");
        }
        row("Ticks", "Тактов", v.ticks + " / 11");
        row("Lock file", "Файл зависимостей", v.installed_lock);
        break;
      case "artifact":
        row("CI", "CI", v.tested + " · " + v.tested_sha256.slice(0,12));
        row("Production", "Прод", v.running + " · " + v.running_sha256.slice(0,12));
        row("Staging", "Стенд", v.staging);
        row("Checks", "Проверки", chain(Object.entries(v.checks).map(([k,ok]) => k + (ok ? " ✓" : " ×"))));
        break;
      case "slowquery":
        row("SQLite plan", "План SQLite", v.plan.join(" · "));
        row("Predicate", "Условие", v.sql.split(" WHERE ")[1].split(" ORDER BY ")[0]);
        row("Matched IDs", "Номера строк", chain(v.matches));
        row("After INSERT", "После INSERT", chain(v.after_insert, i => !v.matches.includes(v.after_insert[i])));
        break;
      case "backup": {
        const ids = v.confirmed.map(r => r[0]);
        const found = v.restored.map(r => r[0]);
        row("Confirmed", "Подтверждены", chain(ids));
        row("ZIP", "ZIP", chain(ids.map(n => v.snapshot.includes(n) ? n : "—"), i => !v.snapshot.includes(ids[i])));
        row("Restored", "Вернулись", chain(ids.map(n => found.includes(n) ? n : "—"), i => !found.includes(ids[i])));
        break;
      }
      case "zombies":
        row("Parent PID", "PID родителя", v.parent);
        row("Started", "Запущено", v.started);
        row("Exit codes", "Коды выхода", v.exits.length ? chain(v.exits) : "—");
        row("Before cleanup", "До очистки", chain(v.states, () => true));
        break;
      case "starvation":
        row("Execution order", "Порядок запуска", chain(v.done.map(([q,n]) => q+" "+n), i => v.done[i][0] === "api"));
        row("API wait in ticks", "Ожидание API в тактах", chain(v.waits));
        break;
      case "cutover":
        row("Tick", "Такт", chain(v.history.map(r => r[0])));
        row("DNS", "DNS", chain(v.history.map(r => r[1])));
        row("New socket", "Новый сокет", chain(v.history.map(r => r[2])));
        row("Pooled socket", "Из пула", chain(v.history.map(r => r[3])));
        break;
      case "deploy":
        row("Decisions", "Решения", chain(v.decisions));
        row("Selected", "Выбрана версия", v.active.prod);
        row("Running", "Запущена версия", v.running.prod);
        row("SHA-256", "SHA-256", v.artifacts.prod.slice(0,16) + "…");
        break;
      case "alerts":
        if (!v.firing) return null;
        row("Minute", "Минута", chain(v.firing.map((_,i) => i+1)));
        row("Firing", "Тревога", chain(v.firing.map(on => on ? "ON" : "—"), i => v.firing[i]));
        row("ACK", "ACK", v.ack.length ? chain(v.ack.map(a => a.join(" "))) : "—");
        break;
      case "events":
        row("Open files", "Дескрипторы", v.open_fds + " / 19");
        row("Memory", "Память", v.retained_kib + " / 240 KiB");
        break;
    }
  }
  return list.children.length ? list : null;
}
