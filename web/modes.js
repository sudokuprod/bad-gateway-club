"use strict";

// No terminal stream or commands are recorded. The only history passed to the next
// shift consists of case names, choices and counts from confirmed measurements.
window.bgcModes = (() => {
  const local = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const ticket = id => (window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS)[id];
  const formats = {
    academy: ["Academy", "Обучение"], practice: ["Practice", "Практика"],
    interview: ["Interview", "Собеседование"], shift: ["On-call", "Дежурство"],
    challenge: ["Challenge", "Вызов"], review: ["Review", "Ревью"]
  };
  const skills = [
    ["Linux", "Linux", "rates stock queue space events storage"],
    ["HTTP & routing", "HTTP и маршрутизация", "checkout uploads returns clients cutover"],
    ["Delivery guarantees", "Доставка и повторы", "delivery papers retries receipt backlog"],
    ["Data integrity", "Целостность данных", "ledger billing writers profile prices coupon"],
    ["Observability", "Наблюдаемость", "alerts latency report probes"],
    ["Safe releases", "Безопасный релиз", "rollout deploy drain canary rollback"],
    ["AI operations", "Эксплуатация ИИ", "inference evals copilot"]
  ];
  const changedCause = (id, facts, library) => library?.dynamic?.includes(id) &&
    facts.includes(["delivery", "retries", "probes"].includes(id) ? "alternate" : "replay");

  // Wait for two other distinct recoveries. A fresh replay requires the
  // original sandbox and must never take over an existing second attempt.
  function due(library) {
    if (!library?.saved) return null;
    const passed = library.attempts.filter(a => a.passed && Number.isFinite(Date.parse(a.passed)));
    const candidates = passed.filter(a => {
      const id = a.case, repeat = id + ":repeat";
      if (a.repeat || !library.dynamic?.includes(id) || !library.running.includes(id) ||
          library.identities[id] !== a.id || library.blocked.includes(id) ||
          library.blocked.includes(repeat) || library.running.includes(repeat) ||
          changedCause(id, library.skills?.[id] || [], library)) return false;
      const others = passed.filter(b => b.case !== id && Date.parse(b.passed) > Date.parse(a.passed));
      return new Set(others.map(b => b.case)).size >= 2;
    });
    candidates.sort((a,b) => Number(b.help)-Number(a.help) || Date.parse(a.passed)-Date.parse(b.passed));
    return candidates[0]?.case;
  }
  const assignment = !location.hash && history.state?.desk ? history.state.round : null;
  let catalog, sample, reportButton, reportLabel;
  const action = (label, run, primary = false) => {
    const button = element("button", label);
    button.type = "button";
    button.onclick = run;
    if (primary) button.className = "study-primary";
    return button;
  };
  const text = (tag, en, ru) => element(tag, local(en, ru));
  const block = className => {
    const node = element("div");
    node.className = className;
    return node;
  };
  function sheet(title) {
    const dialog = element("dialog");
    dialog.className = "study-sheet";
    const top = block("study-top");
    const heading = element("h2", title);
    heading.id = "study-title";
    const close = action(local("Close", "Закрыть"), () => dialog.close());
    top.append(heading, close);
    const body = block("study-content");
    dialog.setAttribute("aria-labelledby", heading.id);
    dialog.onclose = () => dialog.remove();
    dialog.append(top, body);
    document.body.append(dialog);
    dialog.showModal();
    return {body, close: () => dialog.close()};
  }

  function profile() {
    const {library, cases} = catalog.info();
    const facts = library?.skills || {};
    const panel = sheet(local("Skill map", "Карта навыков"));
    const body = panel.body;
    const guide = element("details");
    guide.append(text("summary", "How the counts work", "Как считаются результаты"),
      text("p", "Each column counts distinct labs. A lab can appear in more than one column.",
        "В каждой колонке одно задание учитывается один раз. Оно может попасть сразу в несколько колонок."));
    const table = element("table");
    table.setAttribute("aria-label",local("Recoveries by topic","Восстановление по навыкам"));
    table.className = "study-skills";
    const labels = element("tr");
    for (const pair of [["Topic", "Навык"], ["Passed", "Пройдено"], ["Guided", "С помощью"],
        ["Solo", "Без помощи"], ["New", "Новое"]]) {
      const col = text("th", ...pair);
      col.scope = "col";
      labels.append(col);
    }
    table.createTHead().append(labels);
    const rows = table.createTBody();
    const next = [];
    const extra = cases.filter(id => !skills.some(([, ,ids]) => ids.split(" ").includes(id)));
    for (const [en,ru,ids] of [...skills, ["Custom labs","Свои задания",extra.join(" ")]]) {
      const set = ids.split(" ").filter(id => cases.includes(id));
      if (!set.length) continue;
      const row = element("tr");
      const title = text("th", en, ru);
      title.scope = "row";
      row.append(title);
      const count = test => set.filter(id => test(facts[id] || [], id)).length;
      const done = count(f => f.includes("recovered"));
      row.append(element("td", done + "/" + set.length),
        ...["guided", "solo"].map(key => element("td", count(f => f.includes(key)))),
        element("td", count((f,id) => f.includes("firstSolo") || changedCause(id,f,library))));
      for (let i=1;i<row.cells.length;i++) row.cells[i].dataset.caption = labels.cells[i].textContent;
      rows.append(row);
      const free = set.filter(id => !library?.blocked.includes(id) && !library?.running.includes(id) && !facts[id]);
      if (free.length) next.push({id:free[0], priority:done && !count(f => f.includes("solo")) ? 0 : done ? 1 : 2});
    }
    guide.append(text("p", "Solo means no built-in help before the first pass. New counts independent first attempts and independent replays with a different cause. Older attempts may lack this information.",
      "Без помощи — до первой успешной проверки не было встроенных подсказок. Новое — самостоятельное решение с первой попытки или повтор с другой причиной. Для старых попыток часть данных недоступна."));
    const revisit = due(library);
    const transfer = facts.receipt?.includes("recovered") && !facts.billing &&
      !library.blocked.includes("billing") && !library.running.includes("billing");
    const first = !Object.keys(facts).length && !library.running.length && !library.blocked.includes("checkout");
    const suggestion = first ? {id:"checkout", priority:2} : transfer ? {id:"billing", priority:0} :
      next.sort((a,b) => a.priority - b.priority)[0];
    if (revisit) {
      body.append(element("h3", local("Revisit · ", "Повтор · ") + ticket(revisit).title),
        text("p", "You’ve recovered two other services since this lab. Investigate the same symptom with a new cause. The original files stay available.",
          "После этой заявки вы восстановили ещё два сервиса. Теперь у знакомого сбоя другая причина. Файлы первой попытки сохранятся."));
      if (library.active) body.append(switchNote());
      const replay = action(local("Start independent replay", "Начать самостоятельный повтор"), () => {
        panel.close();
        catalog.launch(revisit + ":repeat");
      }, true);
      replay.id = "spaced-replay";
      body.append(replay);
    } else if (suggestion) {
      body.append(transfer ? text("h3","Apply the skill to billing","Проверьте навык на биллинге") :
        text("h3", "Next lab", "Следующее задание"),
        element("p", ticket(suggestion.id).impact),
        action(ticket(suggestion.id).title, () => {
          panel.close();
          catalog.select(suggestion.id);
          if (suggestion.priority < 2) window.walkthrough.setMode(false);
        }, true));
    }
    body.append(table, guide);
    guide.append(text("p", "This local summary survives lab cleanup within the same host session. An empty column is not an assessment of your skill.",
      "Сводка хранится локально в рамках одной сессии даже после остановки лабораторий. Пустая колонка означает, что пока нет данных."));
  }

  // Bounded local fault models. A counterexample must exercise the reference
  // and the proposed change on exactly the same ordered set of operations.
  function replay(steps, revision) {
    const receipts = new Map(), shipments = [], responses = [], snapshots = [];
    for (const event of steps) {
      if (event === "restart") {
        if (revision === "A") receipts.clear();
      } else {
        const key = revision === "B" ? "sku-5" : event;
        if (!receipts.has(key)) {
          shipments.push(event);
          receipts.set(key, event);
        }
        responses.push(receipts.get(key));
      }
      snapshots.push({sent:shipments.join(", "), receipts:responses.join(", ")});
    }
    return snapshots;
  }

  function review() {
    const {body} = sheet(local("Review a proposed fix", "Ревью исправления"));
    body.append(text("p",
      "A team changed how orders are remembered. Both A and B buy the same item. Sending an order again should return its original receipt and leave one shipment. This must also hold after a restart.",
      "Команда изменила учёт заказов. В заказах A и B один и тот же товар. Повтор должен вернуть исходную квитанцию и сохранить одну отгрузку по заказу, в том числе после перезапуска."),
      text("small", "Local simulation. A review does not change your Linux lab results.",
        "Локальная модель. Результат ревью не меняет прогресс по лабораториям Linux."));
    const revisions = block("study-line");
    const actions = block("study-line");
    const sequence = block("study-steps");
    const output = block("study-review");
    output.setAttribute("aria-live","polite");
    let revision = "A";
    const steps = [];
    const label = id => id === "restart" ? local("Restart","Перезапуск") : local("Send ","Заказ ") + id;
    const run = action(local("Compare results", "Сравнить результаты"), () => {
      const truth = replay(steps, "reference"), patch = replay(steps, revision);
      const mismatch = truth.findIndex((a,i) => a.sent !== patch[i].sent || a.receipts !== patch[i].receipts);
      const index = mismatch < 0 ? steps.length - 1 : mismatch;
      output.replaceChildren(element("h3", mismatch < 0 ? local("Same result", "Различий нет") :
        local("Counterexample at action ", "Различие на действии ") + (index + 1)));
      output.dataset.found = String(mismatch >= 0);
      for (const [name, result] of [[local("Reference", "Эталон"), truth[index]],
                                   [local("Patch ", "Правка ") + revision, patch[index]]]) {
        const row = block("study-result");
        row.append(element("strong",name),
          element("span",local("Shipments · ","Отгрузки · ") + (result.sent || "—")),
          element("span",local("Receipts · ","Квитанции · ") + (result.receipts || "—")));
        output.append(row);
      }
      output.append(mismatch < 0 ? text("p","Try another sequence. One match cannot prove the patch correct.",
        "Измените последовательность. Одного совпадения недостаточно, чтобы подтвердить исправность.") :
        text("p","Which user was affected? Reduce the sequence until removing any action hides the defect.",
          "Кого затронул сбой? Сократите пример так, чтобы без любого из оставшихся действий дефект исчезал."));
      output.scrollIntoView({block:"nearest"});
    },true);
    run.id = "compare-revision";
    const undo = action(local("Undo", "Отменить"), () => { steps.pop(); draw(); });
    const clear = action(local("Reset", "Сначала"), () => { steps.length = 0; draw(); });
    function draw() {
      for (const btn of revisions.children) btn.setAttribute("aria-pressed", String(btn.dataset.revision === revision));
      for (const btn of actions.children) btn.disabled = steps.length >= 8;
      run.disabled = undo.disabled = clear.disabled = !steps.length;
      sequence.replaceChildren(...steps.map((key,i) => element("span", (i + 1) + " · " + label(key))));
      if (!steps.length) sequence.append(text("p", "Build a test with up to 8 actions.", "Соберите проверку из 1–8 действий."));
      output.replaceChildren();
      delete output.dataset.found;
    }
    for (const id of ["A","B"]) {
      const btn = action(local("Patch ", "Правка ") + id, () => { revision = id; draw(); });
      btn.dataset.revision = id;
      revisions.append(btn);
    }
    for (const id of ["A","B","restart"]) {
      const btn = action(label(id), () => { steps.push(id); draw(); });
      btn.dataset.event = id;
      actions.append(btn);
    }
    const bar = block("study-line");
    bar.append(run, undo, clear);
    body.append(revisions, text("h3","Test sequence","Последовательность"), actions, sequence, bar, output);
    draw();
  }

  // A shift carries a handoff, never the source shell, into the next environment.
  function fresh(id, library) {
    if (!library || library.blocked.includes(id)) return null;
    if (!library.running.includes(id)) return id;
    const row = slot => library.attempts.find(a => a.id === library.identities[slot]);
    if (!row(id)?.passed) return id;
    const repeat = id + ":repeat";
    if (!row(repeat)?.passed && !library.blocked.includes(repeat)) return repeat;
    return null;
  }

  function launch(mode) {
    if (mode === "academy" || mode === "practice") {
      window.walkthrough.setMode(mode === "academy");
      $("#selected-lab").scrollIntoView({block:"nearest"});
      return;
    }
    if (mode === "review") return review();
    const {library, selected, cases} = catalog.info();
    if (!library) return;
    const {body,close} = sheet(local(...formats[mode]));
    let slot;
    if (mode === "challenge") {
      const unseen = cases.filter(id => !library.running.includes(id) && !library.blocked.includes(id) &&
        !Object.hasOwn(library.skills || {}, id));
      const variants = cases.filter(id => library.dynamic?.includes(id) && fresh(id,library) === id + ":repeat" &&
        !library.running.includes(id + ":repeat") && !changedCause(id, library.skills?.[id] || [], library));
      const pool = unseen.length ? unseen : variants.map(id => id + ":repeat");
      slot = pool[Math.floor(Math.random() * pool.length)];
      body.append(text("p", "Draw a random lab you haven’t opened in this session or try a fresh cause on replay. The ticket appears when Bash opens. The desk hides guidance. Using a hint in Bash still counts as help.",
        "Получите случайное задание, которое ещё не открывали в этой сессии, или повтор с другой причиной. Заявка появится при запуске Bash. Наставник скрыт. Подсказка в Bash засчитывается как помощь."));
    } else if (mode === "interview") {
      slot = fresh(selected.split(":")[0],library);
      body.append(element("h3", ticket(selected.split(":")[0]).title),
        text("p","Explain the customer impact and name two hypotheses. Record your prediction in the interview sheet before the first experiment. Revisit it after the service check and prepare a one-minute handoff.",
          "Оцените влияние на пользователей и назовите две гипотезы. До первого эксперимента запишите прогноз в бланк собеседования. После проверки вернитесь к прогнозу и подготовьте минутный рассказ о результате."),
        text("small","Service checks measure observed results. Review your explanation with a partner.",
          "Автопроверка оценивает работу сервиса. Обсудите свои выводы с напарником."));
    } else {
      slot = fresh("rollout", library);
      body.append(text("h3","Three linked incidents", "Три связанных инцидента"),
        text("p","Orders fail during a rollout. Restore traffic, then choose which consequence to investigate first. Your choice sets the next two labs.",
          "При выкладке часть заказов теряется. Восстановите трафик и решите, какие последствия разбирать дальше. От решения зависят следующие два задания."),
        text("small","Each lab has its own Linux sandbox. The handoff carries the measurements and your decision to the next stage.",
          "У каждого задания своё окружение Linux. При передаче смены сохранятся результаты проверок и ваше решение."));
    }
    if (slot) {
      const active = library.active && library.active + (library.repeat ? ":repeat" : "");
      if (active && slot !== active) body.append(switchNote());
      if (library.running.includes(slot)) body.append(text("p","This lab will resume its existing files and history.",
        "Задание откроется с сохранёнными файлами и историей."));
      body.append(action(mode === "challenge" ? local("Draw and start","Выбрать и начать") :
        local("Start","Начать"), () => {
        close();
        catalog.launch(slot, {mode, past:[]});
      },true));
    } else unavailable(body);
  }
  const switchNote = () => text("p", "Save changes before switching. The current shell and its jobs will close.",
    "Сохраните изменения перед переходом. Текущий терминал и его задачи завершатся.");
  function unavailable(body) {
    body.append(text("p","No eligible lab is available. Choose a different incident or start a fresh session on the host.",
      "Нет доступной попытки. Выберите другой инцидент или создайте новую сессию в терминале компьютера."),
      element("code","./bgc --web --session new-round"));
  }

  function catalogue(api) {
    catalog = api;
    const group = block("study-modes");
    group.setAttribute("role","group");
    for (const key of Object.keys(formats)) {
      const btn = action("", () => launch(key));
      btn.dataset.mode = key;
      group.append(btn);
    }
    $("#language").before(group);
    const profileLink = action("", profile);
    profileLink.id = "open-skills";
    $("#history-title").after(profileLink);
    return () => {
      group.setAttribute("aria-label",local("Training mode", "Формат тренировки"));
      const {library, starting} = api.info();
      const selected = window.walkthrough.guided() ? "academy" : "practice";
      for (const btn of group.children) {
        const key = btn.dataset.mode;
        btn.textContent = local(...formats[key]);
        btn.disabled = starting || (!library && !["academy","practice","review"].includes(key));
        if (["academy","practice"].includes(key)) btn.setAttribute("aria-pressed",String(key === selected));
        else btn.setAttribute("aria-haspopup","dialog");
      }
      profileLink.textContent = local("Skill map","Карта навыков");
      profileLink.disabled = !library || starting;
    };
  }

// Manual notes live in this document until the user downloads them.
  // Never copy raw snapshots, session identifiers or note contents to history.
  const drafts = new Map();
  let round = assignment;
  const mode = () => round?.mode;
  const completed = data => data?.latest?.passed && data.status === "restored";
  const online = () => $("#connection")?.classList.contains("pass") && $("#offline").hidden;
  const visibleEvidence = new Set(["start","probe","check","edit","reload","error","restored"]);
  function measurement(data) {
    const useful = data.timeline.filter(event => visibleEvidence.has(event.kind));
    const checks = data.latest?.checks || [];
    return {
      id: data.case, at:data.latest?.checkedAt,
      succeeded:checks.filter(c => c.ok).length, total:checks.length,
      probes:useful.filter(e => e.kind === "probe").length,
      failed:useful.filter(e => e.kind === "check").length
    };
  }
  function resultLine(row) {
    return ticket(row.id).title + " · " + utc(row.at) + " UTC · " + row.succeeded + "/" + row.total +
      local(" passed · Probes ", " пройдено · Запросы ") + row.probes +
      local(" · Failed checks ", " · Неудачные проверки ") + row.failed;
  }
  const choices = {
    drain: ["Take the affected replica out of rotation", "Вывести проблемную реплику из ротации"],
    retries: ["Investigate the client's repeated requests", "Проверить повторы запросов клиента"],
    backlog: ["Clear the queue after the traffic shift", "Разобрать очередь после переноса трафика"],
    receipt: ["Reconcile deliveries after retries", "Сверить отгрузки после повторных запросов"]
  };
  function handover(body, data, close) {
    if (mode() !== "shift") return;
    const past = round.past;
    body.append(element("h3", local("On-call · ", "Дежурство · ") + (past.length+1) + "/3"));
    for (const row of past) {
      body.append(element("p", resultLine(row)), element("strong",local(...choices[row.choice])));
    }
    const restored = online() && completed(data);
    if (!restored) {
      body.append(text("p", "Confirm recovery in Bash to hand over this stage.",
        "Подтвердите восстановление в Bash, чтобы перейти к следующему этапу."));
      return;
    }
    if (past.length === 2) {
      body.append(text("p", "Shift complete. Include the trade-off behind your first decision in the report.",
        "Смена завершена. Опишите в отчёте, чем пришлось пожертвовать при выборе следующего действия."));
      return;
    }
    const branches = !past.length ? ["drain","retries"] :
      [past[0].choice === "drain" ? "backlog" : "receipt"];
    const {library} = catalog.info();
    if (!library) {
      body.append(text("p","Reopen the report once the catalogue connects.","Откройте отчёт заново после подключения каталога."));
      return;
    }
    body.append(switchNote());
    for (const id of branches) {
      const slot = fresh(id,library);
      const next = action(local(...choices[id]), () => {
        // A stale or regressed result cannot advance the shift.
        if (!online() || !completed(sample) || sample.latest.checkedAt !== data.latest.checkedAt) {
          close();
          report();
          return;
        }
        close();
        catalog.launch(slot, {mode:"shift",past:[...past,{...measurement(sample),choice:id}]});
      },true);
      next.disabled = !slot;
      next.dataset.stage = id;
      body.append(next);
      if (!slot) unavailable(body);
    }
  }

  const prompts = [
    ["Hypothesis and prediction", "Гипотеза и прогноз"],
    ["Cause and decisive observation", "Причина и решающее наблюдение"],
    ["Change and rollback plan", "Изменение и план отката"],
    ["Remaining risk and prevention", "Оставшийся риск и профилактика"]
  ];
  const observed = {
    start:["Lab started","Начало"], probe:["Request","Запрос"], edit:["Edit","Правка"],
    reload:["Reload requested","Запрос перезагрузки"], check:["Check incomplete","Проверка не пройдена"],
    restored:["Recovered","Восстановлено"], error:["Measurement unavailable","Проверка недоступна"]
  };
  function interview(body, data, draft) {
    body.append(text("h3","Interview notes", "Бланк собеседования"));
    if (!data.timeline.some(e => ["probe","check","edit","reload","restored"].includes(e.kind))) {
      body.append(text("p","Which two causes fit the symptom? What do you expect your first test to reveal?",
        "Какие две причины подходят под этот симптом? Что вы ожидаете увидеть при первой проверке?"));
    } else if (!completed(data)) {
      body.append(text("p","What did the first observation rule out? Which operation could your change affect?",
        "Какую причину удалось исключить? На какие ещё операции может повлиять ваша правка?"));
    } else {
      body.append(element("p", ticket(data.case).review),
        text("p","Give a one-minute handoff. State the impact, evidence, change, validation and one risk. Ask a partner to challenge the weakest claim.",
          "За минуту опишите влияние сбоя, наблюдения, правку, результат проверки и один риск. Предложите напарнику оспорить самый слабый довод."));
    }
    if (draft[0]?.trim()) {
      body.append(element("p",local("Your prediction · ","Ваш прогноз · ") + draft[0].slice(0,320)));
    }
  }

  function report() {
    const data = sample;
    if (!data) return;
    const {body, close} = sheet(local("Incident report","Отчёт об инциденте"));
    const lines = ["Bad Gateway Club",ticket(data.case).title,ticket(data.case).impact];
    const draft = drafts.get(data.case) || [];
    drafts.set(data.case,draft);
    if (mode() === "interview") interview(body,data,draft);
    if (mode() === "challenge") {
      const solo = data.practice?.passed && data.practice.solo;
      const assisted = data.practice?.help || data.timeline.some(e => e.kind === "hint");
      body.append(element("strong", solo ? local("Independent recovery recorded","Записано самостоятельное решение") :
        assisted ? local("Built-in help used","Использованы подсказки") :
        local("Challenge in progress","Вызов в процессе")));
    }
    handover(body,data,close);
    for (const row of round?.past || []) lines.push(resultLine(row),local(...choices[row.choice]));
    body.append(element("h3",ticket(data.case).title),element("p",ticket(data.case).impact));
    const row = measurement(data);
    const status = !online() ? local("Disconnected · previous results only","Нет связи · прошлые результаты") :
      completed(data) ? local("Recovered","Восстановлено") :
      row.total ? local("Recovery incomplete","Восстановление не подтверждено") :
      local("No current measurement","Нет актуального измерения");
    const statusLine = row.total ? status + " · " + row.succeeded + "/" + row.total + " · " +
      utc(row.at) + " UTC" : status;
    const evidence = block("study-proof");
    if (online() && row.total) evidence.classList.add(completed(data) ? "confirmed" : "pending");
    evidence.append(element("strong", statusLine));
    lines.push(statusLine);
    // Keep diagnostic rows out of a failing attempt, even in the downloaded file.
    if (completed(data)) {
      for (const check of data.latest.checks) {
        const name = proofText(check.name);
        lines.push(name);
        evidence.append(element("span", name));
      }
    }
    const pulse = data.pulse;
    if (pulse && Number.isFinite(pulse.total) && Number.isFinite(pulse.errors)) {
      const line = local("Service traffic · 30 s · Requests ","Трафик сервиса · 30 с · Запросы ") +
        pulse.total + local(" · Errors ", " · Ошибки ") + pulse.errors +
        (Number.isFinite(pulse.p95) ? " · p95 " + (pulse.p95 / 1000).toFixed(2) + local(" ms"," мс") : "") +
        (pulse.clipped ? local(" · partial window"," · неполное окно") : "");
      evidence.append(element("span", line));
      lines.push(line);
    }
    body.append(evidence);
    const history = element("details");
    const events = data.timeline.filter(e => visibleEvidence.has(e.kind));
    const title = local("Recorded events","События в хронологии") + " · " + events.length;
    history.append(element("summary",title));
    lines.push("", title);
    for (const ev of events) {
      const line = utc(ev.at) + " UTC · " + local(...observed[ev.kind]);
      history.append(element("p",line));
      lines.push(line);
    }
    body.append(history, text("h3","Your analysis","Ваш разбор"));
    prompts.forEach(([en,ru],i) => {
      const label = element("label",local(en,ru));
      const field = element("textarea");
      field.rows = 2;
      field.maxLength = 1000;
      field.value = draft[i] || "";
      field.autocomplete = "off";
      field.spellcheck = false;
      field.oninput = () => { draft[i] = field.value; };
      label.append(field);
      body.append(label);
    });
    body.append(text("small","Only the snapshot shown above and your entries go into the text file. Save before switching labs or refreshing. Omit sensitive information.",
      "В текстовом файле будут только снимок выше и ваши ответы. Сохраните его до смены задания или обновления страницы. Не вносите личные данные."));
    const download = action(local("Save report","Сохранить отчёт"), () => {
      const notes = prompts.flatMap(([en,ru],i) => ["",local(en,ru), draft[i]?.trim() || "—"]);
      const file = new Blob([[...lines,...notes].join("\n") + "\n"],{type:"text/plain;charset=utf-8"});
      const link = element("a");
      link.download = "bgc-" + data.case + "-report.txt";
      link.href = URL.createObjectURL(file);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    },true);
    download.id = "save-incident";
    body.append(download);
  }

  function updateReportLabel() {
    if (!reportButton || !sample) return;
    const arrived = completed(sample) && online();
    const label = mode() === "interview" ? local("Interview", "Собеседование") :
      mode() === "shift" ? (arrived && round.past.length < 2 ? local("Next incident","Следующий инцидент") :
        local("On-call","Смена") + " · " + (round.past.length + 1) + "/3") :
      mode() === "challenge" ? local("Challenge","Вызов") : local("Report","Отчёт");
    if (reportLabel.textContent !== label) reportLabel.textContent = label;
    reportButton.classList.toggle("ready", !!arrived);
    reportButton.title = local("Incident report","Отчёт об инциденте");
  }
  function setRound(value) {
    round = value;
    if (round && history.state?.desk) history.replaceState({...history.state, round}, "", "/");
    document.body.classList.toggle("challenge-mode", mode() === "challenge");
    if (mode() === "challenge" || mode() === "interview") window.walkthrough.setMode(false, false);
    updateReportLabel();
  }
  function mount() {
    reportButton = action("", report);
    reportButton.id = "incident-report";
    reportButton.setAttribute("aria-haspopup","dialog");
    reportButton.hidden = true;
    reportLabel = element("span");
    reportButton.append(icon("log"),reportLabel);
    $("#session").after(reportButton);
    setRound(round);
    window.addEventListener("languagechange", updateReportLabel);
    new MutationObserver(updateReportLabel).observe($("#connection"),{attributes:true,attributeFilter:["class"]});
  }
  function observe(data) {
    if (!reportButton) return;
    sample = data;
    reportButton.hidden = false;
    updateReportLabel();
  }
  return {catalogue, mount, observe, setRound};
})();
