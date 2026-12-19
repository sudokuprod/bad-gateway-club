"use strict";

// Only the interactive shortcut serves this module. The host chooses the session name.
(() => {
  const labs = {
    checkout: [1, "Then run http 8080/health. Why does one request succeed while the other fails?",
      "Затем выполните http 8080/health. Почему один запрос проходит, а второй нет?"],
    rates: [1, "Find the failed quote in logs. What did the service need to read?",
      "Найдите запрос расчёта в журнале с помощью logs. Какие данные понадобились сервису?"],
    stock: [1, "Look for an HTTP status. Did the client reach a web server at all?",
      "Поищите код HTTP в ответе. Удалось ли клиенту вообще связаться с сервером?"],
    uploads: [1, "Check the response code, then measure the file with wc -c sample.json.",
      "Посмотрите на код ответа, затем измерьте размер файла командой wc -c sample.json."],
    queue: [2, "Look for this job in logs. Which operation did the printer try to perform?",
      "Найдите задание в журнале с помощью logs. Что пытался сделать сервис печати?"],
    space: [2, "Read the Avail column. Compare it with the space needed for the export.",
      "Посмотрите на столбец Avail. Сравните свободное место с объёмом, нужным для выгрузки."],
    prices: [2, "Compare the price in the response with the latest update in logs.",
      "Сравните цену в ответе с последним обновлением в журнале. Его можно открыть командой logs."],
    coupon: [2, "Check whether the discount applied. What time did the store expect?",
      "Применена ли скидка? Какое время ожидал магазин?"],
    alerts: [2, "Match one firing value to each minute. When should the first true appear?",
      "Сопоставьте значения firing с минутами. Когда впервые ожидается true?"],
    latency: [2, "Which two fields look implausible for a busy shift?",
      "Какие два числа выглядят подозрительно для оживлённой смены?"],
    probes: [2, "Read restart and traffic separately. Which decision could make a database outage worse?",
      "Посмотрите отдельно на restart и traffic. Какое решение может усугубить сбой базы?"],
    retries: [3, "Is attempts the number of retries or the total calls? Find the same ID in attempts.ndjson.",
      "В attempts указаны повторы или все вызовы? Найдите тот же ID в attempts.ndjson."],
    deploy: [3, "Which version is active when both jobs finish?",
      "Какая версия активна после завершения обоих заданий?"],
    ledger: [3, "Does the API process respond even though the ledger is unreadable?",
      "Отвечает ли процесс API, когда платёжная база недоступна?"],
    events: [3, "Repeat the request. Which number keeps changing between responses?",
      "Повторите запрос. Какое число меняется от ответа к ответу?"],
    delivery: [3, "Compare the two shipment records. Which fields match and which are different?",
      "Сравните две записи об отправке. Какие поля совпадают, а какие различаются?"],
    rollout: [3, "Compare several consecutive requests. Does the failure repeat in a pattern?",
      "Сравните несколько последовательных запросов. Есть ли закономерность в сбоях?"],
    papers: [3, "Check the number of pending jobs. Does an empty queue prove delivery?",
      "Сколько заданий ждёт обработки? Доказывает ли пустая очередь, что документы доставлены?"],
    returns: [3, "Use logs to follow one request. How many services recorded it?",
      "Проследите путь одного запроса с помощью logs. Сколько сервисов его записали?"]
  };
  Object.assign(labs, MATERIALS.OPENER);
  const pick = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const firstMove = id => pick(labs[id][1], labs[id][2]);

  const routes = {
    all: Object.keys(labs),
    watch: ["oom", "blindspot", "slo"],
    volumes: ["readonly", "tfplan", "backup"],
    first: ["checkout", "uploads", "checkout:repeat"],
    linux: ["rates", "queue", "space"],
    build: ["pipeline", "artifact", "regression"],
    capacity: ["events", "zombies", "starvation"],
    dbops: ["slowquery", "writers", "backup"],
    cascade: ["stock", "flush", "ledger"],
    truth: ["prices", "profile", "report"],
    shiftwork: ["digest", "events", "flush"],
    shops: ["storefront", "blindspot", "canary"],
    state: ["receipt", "billing", "writers"],
    surge: ["drain", "backlog", "canary"],
    edgeops: ["clients", "cutover", "storage"],
    consistency: ["profile", "report", "rollback"],
    ai: ["inference", "evals", "modelgate", "copilot"],
    reply: ["returns", "delivery", "papers"],
    signals: ["alerts", "latency", "retries"],
    recovery: ["probes", "deploy", "ledger"],
    edge: ["stock", "coupon", "rollout"]
  };
  const idOf = slot => slot.split(":")[0];
  const again = slot => slot.endsWith(":repeat");
  const middleOf = (track, slot) => track !== "all" && routes[track].slice(1,-1).includes(slot);
  const trackNames = {
    watch: ["A quiet pager", "Пейджер молчит"],
    volumes: ["Protect paid orders", "Сохранить оплаты"],
    build: ["From CI to production", "От CI до прода"],
    capacity: ["Shared resources", "Общие ресурсы"],
    dbops: ["Database recovery", "Работа с базой"],
    cascade: ["A chain of failures", "Цепочка сбоев"],
    linux: ["Linux on call", "Linux на дежурстве"],
    truth: ["Can you trust a 200?", "Можно ли верить 200"],
    shiftwork: ["Jobs and shutdown", "Задания и остановка"],
    shops: ["Storefront release", "Релиз магазина"],
    state: ["Data integrity", "Целостность данных"],
    surge: ["Under load", "Под нагрузкой"],
    edgeops: ["Infrastructure", "Инфраструктура"],
    consistency: ["Consistency", "Согласованность"],
    ai: ["AI engineering", "ИИ в эксплуатации"],
    all: ["All labs", "Все задания"],
    first: ["First shift", "Первое дежурство"],
    reply: ["Lost replies", "Потерянный ответ"],
    signals: ["On-call signals", "Сигналы дежурного"],
    recovery: ["Safe releases", "Безопасный релиз"],
    edge: ["Edge cases", "Пограничные случаи"]
  };
  const introductions = {
    watch: ["Reconstruct the first kill, recover a missing signal and measure who was affected.",
      "Найдите первое падение, восстановите пропавший сигнал и выясните, кто пострадал."],
    volumes: ["Recover writes, review a volume migration and reconcile the archive.",
      "Верните запись, проверьте перенос тома и сверьте архив с журналом."],
    build: ["Speed up the build, verify the running file and isolate the first failing revision.",
      "Ускорьте сборку, проверьте запущенный файл и найдите первую сбойную версию."],
    capacity: ["Track retained buffers, observe exited workers and protect the smaller queue.",
      "Измерьте память буферов, проверьте завершённые процессы и защитите меньшую очередь."],
    dbops: ["Read an SQLite plan, protect concurrent writes and reconcile an archive against its journal.",
      "Изучите план SQLite, сохраните параллельные записи и сверьте архив с журналом."],
    cascade: ["Restore access first. Check earlier reservations, then keep writes through shutdown and reconcile payments.",
      "Верните доступ. Проверьте прежние брони, сохраните записи при остановке и сверьте платежи."],
    linux: ["Read a protected file, recover a queue and release space while keeping the services up.",
      "Верните доступ к файлу, восстановите очередь и освободите место без остановки сервисов."],
    truth: ["Check what readers actually see after a write. Then decide which requests belong in the report.",
      "Проверьте, что увидят читатели после записи. Затем решите, какие запросы войдут в отчёт."],
    shiftwork: ["Reproduce a scheduled job, watch open files between batches and verify a worker shutdown.",
      "Повторите запуск по расписанию, сравните открытые файлы между сериями и проверьте остановку обработчика."],
    shops: ["Check two shoppers’ carts, test the dashboard and decide whether to promote the release.",
      "Сверьте две корзины, проверьте показания графика и решите, выпускать ли новую версию."],
    state: ["Follow a shipment across a restart, reconcile a bill and investigate blocked writes.",
      "Проследите отправку после перезапуска, сверьте счёт и исследуйте блокировку записи."],
    surge: ["Take a replica out of service, drain a queue and assess a canary release.",
      "Выведите реплику из обслуживания, разберите очередь и оцените пробную версию."],
    edgeops: ["Investigate client compatibility, connection lifetime and storage limits.",
      "Исследуйте совместимость клиентов, время жизни соединений и ограничения хранилища."],
    consistency: ["Follow a write, validate a metric and protect data during a rollback.",
      "Проследите запись, проверьте метрику и сохраните данные при откате."],
    ai: ["Compare models, protect requests during a rollback and review AI advice offline.",
      "Сравните модели, сохраните запросы при откате и проверьте советы ИИ на локальных данных."],
    first: ["Start with guidance. Compare two requests next. Finish on your own with another cause of the original 502.",
      "Начните с наставником. Затем сравните два запроса. В конце разберите другую причину того же 502 самостоятельно."],
    reply: ["Trace an uncertain write, a retry and a missing delivery. Which record proves that the work happened?",
      "Проследите запись, повтор и пропажу при доставке. По каким данным можно установить, что работа выполнена?"],
    signals: ["Tune a page, reconstruct a percentile and count calls behind a single request. Which number would change your diagnosis?",
      "Настройте оповещение, вычислите перцентиль и посчитайте вызовы за одним запросом. Какой показатель изменит ваш диагноз?"],
    recovery: ["Separate health from readiness, replay a deployment race and recover payments. What would prove a rollback is safe?",
      "Решите, когда пускать трафик, разберите гонку выкладок и восстановите платежи. Как убедиться, что откат безопасен?"],
    edge: ["Test an endpoint, a time boundary and an intermittent failure. How many successful probes are enough?",
      "Проверьте доступность сервиса, границу суток и нерегулярный сбой. Сколько успешных запросов достаточно?"]
  };
  const reflections = {
    watch: ["Which healthy reading could have hidden the incident?", "Какой нормальный показатель мог скрыть сбой?"],
    volumes: ["How did you prove a paid order survived?", "Как вы доказали, что оплата сохранилась?"],
    build: ["Which build did you test, and how did you identify it in production?",
      "Какую сборку вы проверили и как узнали её в проде?"],
    capacity: ["Which counts stayed bounded while work was still completed?",
      "Какие счётчики перестали расти при сохранении полезной работы?"],
    dbops: ["What did you compare beyond the last operation?",
      "Что вы сверили, кроме последней операции?"],
    cascade: ["Which data check was still failing after service came back?",
      "Какая проверка данных не прошла после возврата сервиса?"],
    linux: ["What proved you recovered space while keeping the original process?",
      "Как вы доказали, что освободили место и сохранили исходный процесс?"],
    truth: ["Which successful responses would you exclude from p95, and why?",
      "Какие успешные ответы вы исключите из p95 и почему?"],
    shiftwork: ["Which observation before the retry proved that no event was lost?",
      "Какое наблюдение до повторной доставки доказало, что события сохранились?"],
    shops: ["How could missing samples change your release decision?",
      "Как пропавшие измерения могли повлиять на решение о релизе?"]
  };
  const scope = id => {
    if (["rates","space","events","queue"].includes(id)) {
      return pick("Verified on the running service", "Проверка на работающем сервисе");
    }
    return pick("Live traffic and a fresh start from disk", "Работающий сервис и запуск с диска");
  };

  window.startChooser = function() {
    const link = location.hash.match(/^#choose=([a-f0-9]{32})$/);
    const desk = !location.hash && history.state?.desk;
    const token = link?.[1] || desk || (!location.hash && history.state?.choose);
    if (!/^[a-f0-9]{32}$/.test(token)) return false;
    if (link) history.replaceState({choose: token}, "", "/");

    $("header").after($("#lab-picker").content.cloneNode(true));
    window.walkthrough?.choose();
    const catalog = $("#catalog");
    const back = element("button");
    back.id = "all-labs";
    back.className = "outline";
    back.hidden = !desk;
    const arrow = icon("arrow");
    back.append(arrow, element("span"));
    $(".edition").after(back);
    $("#import").hidden = true;
    const begin = $("#begin-lab");
    const rows = new Map();
    const compact = matchMedia("(max-width: 62rem)");
    let library, retry, catalogueError = "", starting = false, chosen = "checkout";
    const launchErrors = new Set(["busy", "baseline", "unavailable", "docker", "launch", "snapshot", "terminal", "build", "limit"]);
    let track = Object.hasOwn(routes, history.state?.track) ? history.state.track : "all";
    const text = (selector, value) => { $(selector).textContent = value; };
    const active = () => library?.active && library.active + (library.repeat ? ":repeat" : "");
    const currentAttempt = slot => library?.attempts.find(a => a.id === library.identities[slot]);
    const completed = slot => {
      const current = currentAttempt(slot);
      const facts = library?.skills?.[idOf(slot)] || [];
      return facts.includes(again(slot) ? "replay" : "recovered") ||
        Boolean(current?.passed && (!current.repeat || current.solo));
    };
    const canRepeat = id => Boolean(currentAttempt(id)?.passed || library?.running.includes(id + ":repeat"));
    let returnMode, returnTrack, refreshRequest;
    const historyPanel = $("#attempts");
    const containers = $("#open-containers");
    let activeHandle, managing = false;
    const reopen = history.state?.containers;

    // Keep only the mode and measured handoff for a paused attempt in this tab.
    // The host changes the opaque attempt key on reset or replacement.
    function parkedRounds(resuming, advancing) {
      const parked = {};
      for (const id of Object.values(library.identities)) {
        const saved = history.state?.parked?.[id];
        if (saved && id !== resuming) parked[id] = saved;
      }
      const id = library.identities[active()];
      const current = history.state?.round;
      if (id && current && !advancing) parked[id] = current;
      return parked;
    }
    containers.onclick = () => openContainers(false);

    function openContainers(limitReached, pauseFailed = false) {
      if (starting || !library || document.querySelector("dialog[open]")) return;
      window.bgcContainers({
        pick, limitReached, pauseFailed:pauseFailed || !!library.pauseFailed, request:manage,
        openLab(slot) {
          if (slot === active()) {
            show(false);
          } else {
            chosen = slot;
            choose(slot);
          }
        }
      });
    }

    // Only the host resolves handles. Closing the terminal is needed exclusively
    // when the learner deliberately parks this tab's active lab.
    async function manage(action, handle) {
      if (managing || starting) return {error:"busy"};
      managing = true;
      const park = action === "pause" && handle && handle === activeHandle;
      try {
        if (park) {
          const detail = {};
          window.dispatchEvent(new CustomEvent("leavedesk", {detail}));
          await detail.closed;
        }
        const data = await exchange({action, handle});
        if (park && typeof data.choose === "string" && /^[a-f0-9]{32}$/.test(data.choose)) {
          history.replaceState({choose:data.choose, track, containers:true, parked:parkedRounds(),
            pauseFailed:!!data.pauseFailed, selected:chosen}, "", "/");
          location.reload();
          return data;
        }
        if (park) window.dispatchEvent(new Event("returndesk"));
        if (Array.isArray(data.items)) {
          activeHandle = data.items.find(row => row.current)?.handle;
          await refresh();
        }
        return data;
      } finally {
        managing = false;
      }
    }

    function exchange(payload) {
      return new Promise(resolve => {
        let channel;
        const fail = () => finish({error:"catalogue"});
        function finish(value) {
          clearTimeout(timer);
          if (channel) {
            channel.onclose = channel.onmessage = channel.onopen = null;
            channel.close();
          }
          resolve(value);
        }
        const timer = setTimeout(fail, 101000);
        try {
          channel = new WebSocket("ws://" + location.host + "/choose");
          channel.onopen = () => channel.send(JSON.stringify({token, ...payload}));
          channel.onclose = fail;
          channel.onmessage = event => {
            try {
              const value = JSON.parse(event.data);
              if (!value || typeof value !== "object") return fail();
              finish(value);
            } catch { fail(); }
          };
        } catch { fail(); }
      });
    }
    const views = () => window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
    const slotLabel = slot => again(slot) ? pick("Independent replay", "Самостоятельный повтор") : views()[slot].title;
    const drawModes = window.bgcModes?.catalogue({
      info: () => ({library: catalogueError ? null : library, starting, selected:chosen, cases:routes.all,
        historyReady: Boolean(library && !refreshRequest && !catalogueError)}),
      launch:choose,
      select(id) {
        if (!historyPanel.hidden) $("#open-history").click();
        switchPath("all");
        const button = rows.get(id);
        button.click();
        if (!compact.matches) button.scrollIntoView({block:"nearest"});
      }
    });
    function drawHistory() {
      const list = library?.attempts || [];
      const passed = new Set(routes.all.filter(completed));
      text("#open-history span", pick("My progress", "Мой прогресс") + " · " + passed.size + "/" + routes.all.length);
      text("#history-title", pick("Practice history", "История попыток"));
      text("#history-help", library?.saved === false ?
        pick("History is temporary. Check write access to reports/.", "История временная. Проверьте доступ к reports/ для записи.") :
        list.length ? pick("Last 48 attempts in this session. Recovery is recorded at the first successful check. Times in UTC.",
          "Последние 48 попыток этой сессии. Восстановление отмечено по первой успешной проверке. Время в UTC.") :
          pick("Your first attempt will appear here. Commands and notes stay out of this history.",
            "Здесь появится первая попытка. Команды и заметки в историю не попадают."));
      if (historyPanel.hidden) return;
      if (library?.running.length) {
        $("#history-help").textContent += pick(" Manage saved attempts in Containers.",
          " Сохранённые попытки доступны в разделе «Контейнеры».");
      }
      $("#attempts ol").replaceChildren(...list.map(a => {
        const li = element("li");
        const title = element("strong", views()[a.case].title);
        const kind = a.repeat ? pick("Replay", "Повтор") : pick("First run", "Основная");
        const how = a.solo ? pick("Independent", "Самостоятельно") : a.help ? pick("With help", "С помощью") :
          a.passed ? pick("Mode unknown", "Режим неизвестен") : pick("No hints yet", "Без подсказок");
        const activeAttempt = Object.values(library.identities).includes(a.id);
        const status = element("span", a.passed ? pick("Restored", "Восстановлено") :
          activeAttempt ? pick("In progress", "В процессе") : pick("Unfinished", "Без зачёта"));
        if (a.passed) status.classList.add("done");
        li.append(element("time", utc(a.passed || a.opened).slice(0,16)), title, element("span", kind + " · " + how), status);
        const slot = a.case + (a.repeat ? ":repeat" : "");
        if (!a.passed && library.identities[slot] === a.id && library.running.includes(slot) &&
            !library.blocked.includes(slot)) {
          const button = element("button", pick("Resume", "Продолжить"));
          button.disabled = starting || !!catalogueError;
          button.onclick = () => {
            if (library.identities[slot] === a.id && !refreshRequest) choose(slot);
          };
          li.append(button);
        }
        return li;
      }));
    }
    $("#open-history").onclick = () => {
      historyPanel.hidden = !historyPanel.hidden;
      $("#open-history").setAttribute("aria-expanded", String(!historyPanel.hidden));
      drawHistory();
    };
    const query = $("#lab-query");
    const skills = window.bgcModes.skills;
    function dropdown(parent, name, values) {
      const field = element("select");
      field.id = name;
      for (const value of values) field.append(new Option("", value));
      $(parent).append(selectField(field));
      return field;
    }
    const compactPath = dropdown("#tracks", "path-compact", Object.keys(routes));
    const skill = dropdown("#lab-filters", "lab-skill", ["all", ...skills.map((_, i) => String(i))]);
    const level = dropdown("#lab-filters", "lab-level", ["all", "1", "2", "3"]);
    const shortcut = $("#path-shortcut");
    const clear = $("#clear-filters");
    const quick = $("#quick-topics");
    const groups = [["All", "Все"], ["Linux", "Linux"], ["HTTP", "HTTP"], ["Jobs", "Задачи"],
      ["Data", "Данные"], ["Metrics", "Метрики"], ["CI/CD", "CI/CD"], ["AI", "ИИ"]];
    groups.forEach((names, i) => {
      const btn = element("button");
      btn.type = "button";
      btn.dataset.topic = i ? String(i - 1) : "all";
      btn.setAttribute("aria-controls", "lab-rows");
      btn.onclick = () => {
        if (starting) return;
        skill.value = skill.value === btn.dataset.topic ? "all" : btn.dataset.topic;
        filterRows();
      };
      quick.append(btn);
    });

    function drawRoute(path) {
      const rail = $("#path-steps");
      rail.hidden = track === "all";
      if (rail.hidden) return;
      rail.setAttribute("aria-label", pick("Path progress", "Прогресс маршрута"));
      if (rail.dataset.track !== track) {
        rail.dataset.track = track;
        rail.replaceChildren(...path.map(slot => {
          const btn = element("button");
          btn.type = "button";
          btn.onclick = () => rows.get(slot).click();
          return btn;
        }));
      }
      path.forEach((slot, i) => {
        const button = rail.children[i];
        const done = completed(slot);
        button.textContent = done ? "✓" : String(i+1);
        button.classList.toggle("finished", done);
        button.setAttribute("aria-current", chosen === slot ? "step" : "false");
        button.title = (i+1) + " · " + slotLabel(slot) + (done ? pick(" · Complete", " · Пройдено") : "");
        button.setAttribute("aria-label", button.title);
        button.disabled = starting;
      });
    }

    function drawResume() {
      const resume = $("#resume-training");
      const slots = (library?.running || []).filter(slot =>
        library.identities[slot] && !library.blocked.includes(slot) && !currentAttempt(slot)?.passed &&
        Object.hasOwn(labs, idOf(slot)));
      const slot = slots.includes(active()) ? active() :
        slots.sort((a,b) => (currentAttempt(b)?.opened || "").localeCompare(currentAttempt(a)?.opened || ""))[0];
      resume.hidden = !slot || !!catalogueError || !!retry;
      if (resume.hidden) return;
      const identity = library.identities[slot];
      resume.disabled = starting || !!refreshRequest;
      text("#resume-training strong", pick("Continue training", "Продолжить тренировку"));
      text("#resume-training small", views()[idOf(slot)].title +
        (again(slot) ? pick(" · Replay", " · Повтор") : "") +
        (library.paused?.includes(slot) ? pick(" · Paused", " · На паузе") : ""));
      resume.onclick = () => {
        if (library?.identities[slot] === identity && library.running.includes(slot) &&
            !library.blocked.includes(slot) && !catalogueError && !refreshRequest) choose(slot);
      };
    }

    function volume(id) {
      const material = TRAINING[id];
      if (!material) return scope(id);
      const measured = library?.attempts.find(a => a.case === id && a.passed && a.opened && a.passed > a.opened);
      const seconds = measured ? Math.round((Date.parse(measured.passed)-Date.parse(measured.opened))/1000) : 0;
      const elapsed = seconds > 0 ? pick(" · Last elapsed ", " · В прошлый раз ") +
        (seconds < 60 ? seconds + pick(" s", " с") : Math.round(seconds/60) + pick(" min", " мин")) : "";
      const checks = SAMPLES[id][1].checks;
      return pick(...material.scope) + " · " + pick("4 probes", "4 пробы") +
        (checks.some(c => c.name === "Cold start") ? pick(" · restart", " · перезапуск") : "") + elapsed;
    }
    $("#empty-preview button").onclick = () => clear.click();
    const toggle = $("#toggle-filters");
    toggle.onclick = () => {
      const open = toggle.getAttribute("aria-expanded") !== "true";
      toggle.setAttribute("aria-expanded", String(open));
      if (open) query.focus();
      else compactPath.scrollIntoView({block:"nearest"});
    };
    let visible = routes.all;
    function resetFilters() {
      query.value = "";
      skill.value = level.value = "all";
    }
    const words = new Map(routes.all.map(id => [id, ticketSearch(id)]));
    function matches(id) {
      const terms = query.value.toLowerCase().trim().split(/\s+/);
      const group = skills[skill.value];
      const haystack = words.get(id);
      return (!group || group[2].split(" ").includes(id)) &&
        (level.value === "all" || Number(level.value) === labs[id][0]) &&
        terms.every(term => haystack.includes(term));
    }
    function filterRows() {
      if (starting) return;
      retry = null;
      $("#lab-rows").scrollTop = 0;
      render();
    }
    query.oninput = skill.onchange = level.onchange = filterRows;
    query.onkeydown = event => {
      if (!["ArrowDown", "Enter"].includes(event.key) || !visible.length) return;
      event.preventDefault();
      rows.get(visible[0]).focus();
    };
    clear.onclick = () => {
      resetFilters();
      filterRows();
      (query.getClientRects().length ? query : toggle).focus();
    };
    function switchPath(name) {
      if (starting) return;
      track = name;
      resetFilters();
      const path = routes[track];
      chosen = track === "all" ? idOf(chosen) :
        path.find(slot => !completed(slot) && (!again(slot) || canRepeat(idOf(slot)))) || path[0];
      if (track === "first" && chosen === "checkout") window.walkthrough.setMode(true);
      if (again(chosen) || (track !== "all" && chosen === path.at(-1))) window.walkthrough.setMode(false);
      retry = null;
      render();
    }
    compactPath.onchange = () => switchPath(compactPath.value);
    shortcut.onclick = () => switchPath(track === "all" ? "first" : "all");
    for (const slot of [...Object.keys(labs), "checkout:repeat"]) {
      const id = idOf(slot);
      const row = element("button");
      row.dataset.case = slot;
      row.setAttribute("aria-controls", "selected-lab");
      const bars = element("span");
      bars.className = "difficulty";
      bars.dataset.level = labs[id][0];
      bars.setAttribute("aria-hidden", "true");
      bars.append(element("i"), element("i"), element("i"));
      const level = element("span");
      level.className = "level";
      level.append(bars, element("span"));
      const tile = element("span");
      tile.className = "tile";
      tile.append(icon(id));
      row.append(tile, element("strong"), element("small"), level, icon("arrow"));
      row.onclick = () => {
        if (starting) return;
        chosen = slot;
        if (again(slot) || (track !== "all" && routes[track].indexOf(slot) === routes[track].length - 1)) window.walkthrough.setMode(false);
        retry = null;
        render();
        if (!compact.matches) $("#selected-lab").scrollTop = 0;
        if (compact.matches) {
          $("#selected-lab").focus({preventScroll:true});
          $("#selected-lab").scrollIntoView({block:"start"});
        }
      };
      row.addEventListener("keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const path = visible;
        const at = path.indexOf(slot);
        const next = {ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: path.length - 1};
        if (!Object.hasOwn(next, event.key)) return;
        event.preventDefault();
        rows.get(path[next[event.key]])?.focus();
      });
      rows.set(slot, row);
      $("#lab-rows").append(row);
    }

    function render() {
      const current = active();
      visible = track === "all" ? routes.all.filter(matches) : routes[track];
      if (visible.length && !visible.includes(chosen)) chosen = visible[0];
      const empty = !visible.length;
      $("#selected-lab").hidden = empty;
      $("#empty-labs").hidden = !empty;
      $("#empty-preview").hidden = !empty;
      text("#empty-preview h2", pick("No matching incidents", "Заданий не нашлось"));
      text("#empty-preview button", pick("Show all labs", "Показать все задания"));
      text("#empty-labs", pick("No match. Try a symptom, an HTTP code or a different level.",
        "Ничего не найдено. Попробуйте другой симптом, код HTTP или уровень."));
      const id = idOf(chosen);
      const guided = window.walkthrough.guided() && !again(chosen);
      const middle = middleOf(track, chosen);
      const running = library?.running || [];
      const blocked = library?.blocked || [];
      const used = library?.used ?? (running.length + blocked.length);
      const limit = library?.limit || 4;
      containers.disabled = starting || !library;
      containers.dataset.full = String(used >= limit);
      text("#open-containers span", pick("Containers", "Контейнеры") + (library ? " · " + used + "/" + limit : ""));
      const suffix = library?.session && library.session !== "main" ? " --session " + library.session : "";
      const texts = window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
      const levels = pick(["", "Beginner", "Intermediate", "Advanced"], ["", "Начальный", "Средний", "Продвинутый"]);
      const selected = texts[id];
      const target = retry?.slot || chosen;
      const returning = target === current;
      const switching = current && !returning;
      const txt = text;
      drawHistory();
      drawResume();
      drawModes?.();
      quick.hidden = track !== "all";
      quick.setAttribute("aria-label", pick("Filter by topic", "Быстрый выбор темы"));
      [...quick.children].forEach((btn, i) => {
        btn.textContent = pick(...groups[i]);
        btn.disabled = starting;
        btn.setAttribute("aria-pressed", String(skill.value === btn.dataset.topic));
      });
      drawRoute(visible);
      const pathLabel = pick("Practice paths", "Учебные маршруты");
      compactPath.setAttribute("aria-label", pathLabel);
      compactPath.disabled = shortcut.disabled = query.disabled = skill.disabled = level.disabled = clear.disabled = starting;
      for (const option of compactPath.options) option.textContent = pick(...trackNames[option.value]);
      compactPath.value = track;
      shortcut.textContent = pick(...trackNames[track === "all" ? "first" : "all"]);
      $("#lab-filters").hidden = track !== "all";
      toggle.hidden = track !== "all";
      toggle.textContent = pick("Search and filters", "Поиск и фильтры");
      query.placeholder = pick("Symptom, HTTP code or name", "Симптом, код HTTP или название");
      query.setAttribute("aria-label", query.placeholder);
      for (const [field, title, labels] of [
        [skill, pick("All skills", "Все навыки"), skills.map(([en,ru]) => pick(en,ru))],
        [level, pick("All levels", "Все уровни"), levels.slice(1)]
      ]) {
        field.setAttribute("aria-label", title);
        [title, ...labels].forEach((value,i) => field.options[i].textContent = value);
      }
      clear.textContent = pick("Clear filters", "Сбросить");
      clear.hidden = track !== "all" || !(query.value || skill.value !== "all" || level.value !== "all");
      const path = visible;
      $("#track-desc").hidden = track === "all";
      if (track !== "all") {
        const progress = path.filter(completed).length;
        const done = progress === path.length;
        const reflection = reflections[track] ? pick(...reflections[track]) : track === "first" ?
          pick("What did you observe on the second 502 that ruled out your first explanation?",
            "Какое наблюдение при втором 502 исключило вашу первую версию?") :
          track === "signals" || track === "recovery" ?
          pick("Interview question · Which tempting fix would you reject? Cite one measurement and one remaining risk.",
            "Вопрос на собеседовании · От какого быстрого решения вы откажетесь? Назовите один замер и один оставшийся риск.") :
          pick("Which observation would you keep for your next shift?",
            "Какое наблюдение вы запишете для следующего дежурства?");
        txt("#track-desc", progress + "/" + path.length + " · " +
          (done ? pick("Path complete. ", "Маршрут пройден. ") + reflection : pick(...introductions[track])));
      }
      for (const [slot,row] of rows) row.hidden = !path.includes(slot);
      if ($("#lab-rows").dataset.path !== track) {
        $("#lab-rows").dataset.path = track;
        for (const slot of path) $("#lab-rows").append(rows.get(slot));
        $("#lab-rows").scrollTop = 0;
        $("#selected-lab").scrollTop = 0;
      }
      txt("#all-labs span", catalog.hidden ? pick("All labs", "Все тренажёры") : pick("Back to Bash", "К терминалу"));
      txt("#catalog-title", pick("Choose a lab", "Выберите тренажёр"));
      txt("#catalog-intro", guided ? pick(
        "Pick an incident to preview the goal and your first command.",
        "Выберите инцидент, чтобы увидеть цель и первую команду.") :
        pick("Choose a ticket. Decide what to investigate first.", "Выберите заявку и решите, с чего начать расследование."));
      txt("#jump-list span", pick("Browse all labs", "К списку заданий"));
      txt("#choices-title", pick("Incidents", "Инциденты"));
      const position = path.indexOf(chosen) + 1;
      txt("#position", clear.hidden ? pick("Selected ", "Выбрано ") + position + " / " + path.length :
        pick("Found ", "Найдено ") + path.length + " / " + routes.all.length);
      for (const [slot, row] of rows) {
        const id = idOf(slot);
        row.disabled = starting;
        row.setAttribute("aria-pressed", String(chosen === slot));
        row.querySelector("strong").textContent = slotLabel(slot);
        row.querySelector(".level span:last-child").textContent = levels[labs[id][0]];
        const note = row.querySelector("small");
        note.textContent = current === slot ? pick("Current", "Открыт") :
          library?.older[slot] ? pick("Older build", "Старая версия") :
          blocked.includes(slot) ? pick("Unavailable", "Недоступен") :
          again(slot) && !canRepeat(id) ? pick("After checkout", "После Checkout") :
          library?.paused?.includes(slot) ? (completed(slot) ? pick("Recovered · paused","Пройдено · на паузе") : pick("Paused","На паузе")) :
          completed(slot) ? pick("Recovered", "Пройдено") :
          running.includes(slot) ? pick("Resume", "Продолжить") :
          id === "checkout" ? pick("Start here", "Для старта") : "";
        note.hidden = !note.textContent;
      }
      const title = $("#preview-title");
      const parts = selected.title.split(/(\b[45]\d\d\b)/);
      title.textContent = parts[0];
      if (parts[1]) title.append(element("em", parts[1]), parts[2]);
      // Show only the symptom already printed on this ticket.
      const pager = $(".pager");
      if (pager.dataset.slot !== chosen || pager.dataset.code !== (parts[1] || "")) {
        $("#pager-code").style.display = parts[1] ? "" : "none";
        $("#pager-icon").style.display = parts[1] ? "none" : "";
        if (parts[1]) {
          document.querySelectorAll("#pager-code g use").forEach((digit, i) => digit.setAttribute("href", "#bf-pager-" + parts[1][i]));
        } else {
          $("#pager-icon use").setAttribute("href", "#" + id);
        }
        if (pager.dataset.slot !== chosen && matchMedia("(prefers-reduced-motion: no-preference)").matches) {
          pager.animate([{transform:"rotate(0)"}, {transform:"rotate(-5deg)"}, {transform:"rotate(3deg)"},
            {transform:"rotate(-1deg)"}, {transform:"rotate(0)"}], {duration:420, easing:"ease-out"});
        }
        pager.dataset.slot = chosen;
        pager.dataset.code = parts[1] || "";
      }
      txt("#preview-impact", selected.impact);
      txt("#target-title", pick("Recovery checks", "Условия восстановления"));
      renderCriteria($("#preview-target"), id);
      txt("#preview-scope", volume(id));
      $("#first-help").hidden = !guided || middle;
      $("#solo-plan").hidden = guided && !middle;
      txt("#solo-plan", pick("What are two possible causes? Find one observation that would distinguish them.",
        "Какие две причины возможны? Найдите наблюдение, которое поможет отличить одну от другой."));
      if (middle && guided) txt("#solo-plan", pick(
        "Try choosing the next command yourself. You can reveal each one when you need it.",
        "Попробуйте подобрать команду сами. На каждом шаге её можно открыть по запросу."));
      txt("#first-title", pick("First command in Bash", "Первая команда в Bash"));
      txt("#preview-command", guided ? INCIDENTS[id].probe : "");
      txt("#preview-action", guided ? firstMove(id) : "");
      $("#switch-warning").hidden = !switching;
      txt("#switch-warning", pick(
        "Switching closes Bash and its jobs. The lab pauses with your files and timeline in memory.",
        "При переходе Bash и его задачи завершатся. Лаборатория останется на паузе с файлами и хронологией."));
      const errors = {
        limit: pick("This session is full. Free a slot in Containers and try again.",
          "Все места заняты. Освободите место в разделе «Контейнеры» и повторите запуск."),
        busy: pick("Another tab is using Bash. Close that connection and retry.",
          "Терминал занят другой вкладкой. Отключите её и попробуйте снова."),
        catalogue: pick("Could not reach the catalogue. Reconnect to load the list of labs.",
          "Нет связи с каталогом. Подключитесь снова, чтобы загрузить список заданий."),
        docker: pick("Cannot read the list of labs from Docker. Check that Docker is running and try again.",
          "Не удалось получить список заданий из Docker. Проверьте, что Docker запущен, и попробуйте снова."),
        build: pick("The lab version changed. In the updated project folder, run ",
          "Версия тренажёра изменилась. В папке обновлённого проекта выполните ") +
          "./bgc --web --session practice-new",
        launch: pick("Could not start or verify this lab. Try again. If this keeps happening, run ./bgc doctor on the host.",
          "Не удалось запустить или проверить задание. Попробуйте снова. Если ошибка повторится, выполните ./bgc doctor на компьютере."),
        snapshot: pick("Could not load the timeline. Try opening the lab again.",
          "Не удалось загрузить хронологию. Попробуйте открыть задание ещё раз."),
        terminal: pick("Could not connect to Bash. Try opening the terminal again.",
          "Не удалось подключиться к Bash. Попробуйте подключиться ещё раз."),
        unavailable: pick("This attempt is unavailable. Check ./bgc status on the host or choose another lab.",
          "Попытка недоступна. Выполните ./bgc status на компьютере или выберите другое задание."),
        baseline: pick("The initial failure could not be verified. Check ./bgc status on the host.",
          "Не удалось подтвердить исходный сбой. Выполните ./bgc status на компьютере."),
        stale: pick("This link has expired. In your host terminal run ",
          "Связь потеряна. В терминале компьютера снова запустите ") + "./bgc --web" + suffix
      };
      const needsFirst = again(target) && !canRepeat(idOf(target));
      const older = !catalogueError && library?.older[target];
      const error = catalogueError || retry?.reason || (blocked.includes(target) ? "unavailable" : needsFirst ? "locked" : "");
      errors.locked = pick("Restore checkout first. Your original files will stay available.",
        "Сначала восстановите Checkout. Файлы первой попытки сохранятся.");
      txt("#launch-error", older ?
        pick("Lab build " + older + " belongs to another version. Reopen that copy to export evidence. Start separately with ",
             "Сборка " + older + " относится к другой версии. Для экспорта откройте прежнюю копию. Начните отдельно через ") +
          "./bgc --web --session practice-new" : errors[error] || "");
      const replay = $("#repeat-lab");
      replay.hidden = !!retry || again(chosen) || !canRepeat(id);
      replay.disabled = starting || !!catalogueError || blocked.includes(id + ":repeat");
      txt("#repeat-lab", running.includes(id + ":repeat") ? pick("Resume replay", "Продолжить повтор") :
        pick("Try independently", "Повторить самостоятельно"));
      $("#repeat-note").hidden = replay.hidden && !again(chosen);
      txt("#repeat-note", blocked.includes(id + ":repeat") ?
        pick("Replay unavailable. Check ./bgc status.", "Повтор недоступен. Проверьте ./bgc status.") :
        (library?.dynamic?.includes(id) ?
          pick("Same ticket, different cause. Your original lab stays available.",
            "Та же заявка с другой причиной. Первая лаборатория сохранится.") :
          pick("A replay opens in a separate lab. The original files stay available.",
            "Повтор проходит отдельно. Файлы первой попытки сохранятся.")) +
          (returning ? pick(" Save edits before leaving Bash.", " Перед выходом из Bash сохраните правки.") : ""));
      $("#launch-error").hidden = !error;
      $("#launch-error").dataset.reason = error;
      const reconnect = catalogueError === "catalogue";
      const pending = reconnect && !!refreshRequest;
      const unavailable = catalogueError === "stale" || error === "build" || blocked.includes(target);
      begin.disabled = empty || starting || pending || (!reconnect && (needsFirst || !library || unavailable));
      back.disabled = starting;
      for (const control of $("#practice-options").children) control.disabled = starting;
      begin.setAttribute("aria-busy", String(starting || pending));
      const retryLabel = {
        shift: pick("Retry on-call shift", "Продолжить дежурство"),
        interview: pick("Retry interview", "Открыть собеседование"),
        challenge: pick("Retry same challenge", "Открыть тот же вызов")
      }[retry?.round?.mode];
      txt("#begin-lab span", starting ? pick("Opening Bash…", "Открываем Bash…") :
        pending ? pick("Connecting…", "Подключаемся…") :
        reconnect ? pick("Reconnect to catalogue", "Подключиться к каталогу") :
        unavailable ? pick("Unavailable", "Недоступно") :
        !library ? pick("Connecting…", "Подключаемся…") :
        needsFirst ? pick("Finish checkout first", "Сначала пройдите Checkout") :
        retry ? retryLabel || (again(target) ? pick("Open replay again", "Открыть повтор") : pick("Try again", "Попробовать снова")) :
        returning ? pick("Back to Bash", "К терминалу") :
        running.includes(chosen) ? pick("Resume lab", "Продолжить") :
        switching ? pick("Switch lab", "Перейти к заданию") : pick("Start lab", "Начать тренировку"));
      if (!catalog.hidden) document.title = pick("Choose a lab", "Выбор тренажёра") + " · Bad Gateway Club";
    }

    function show(open) {
      if (!open) retry = null;
      if (open) {
        returnMode = window.walkthrough.guided();
        returnTrack = track;
      } else if (returnMode !== undefined) {
        // Previewing another path must never count guidance against this lab.
        track = returnTrack;
        if (window.walkthrough.guided() !== returnMode) window.walkthrough.setMode(returnMode, !history.state?.round);
      }
      catalog.hidden = !open;
      document.body.classList.toggle("browsing", open);
      $(".sheet").inert = open;
      $(".skip").hidden = open;
      if (open) {
        if (library?.active) {
          resetFilters();
          chosen = retry && retry.round?.mode !== "challenge" ? retry.slot : active();
          if (!routes[track].includes(chosen)) {
            track = "all";
            chosen = idOf(chosen);
          }
          if (!retry) refresh();
        }
        render();
        window.scrollTo(0, 0);
        $("#catalog-title").focus({preventScroll:true});
        if (!compact.matches) rows.get(chosen).scrollIntoView({block:"nearest"});
      } else {
        document.title = $("#title").textContent + " · Bad Gateway Club";
        render();
        window.dispatchEvent(new Event("resumedesk"));
        $("#terminal textarea")?.focus({preventScroll:true});
      }
    }
    async function choose(slot = chosen, round = null) {
      if (!library || starting || catalogueError) return;
      retry = null;
      const id = library.identities[slot];
      const transfer = round?.mode === 'shift';
      const advancing = round?.mode === "shift" && round.past.length > 0;
      if (!round && id) round = history.state?.parked?.[id] || null;
      if (again(slot)) window.walkthrough.setMode(false, !round);
      if (slot === active() && !transfer) {
        show(false);
        if (round) window.bgcModes?.setRound(round);
        return;
      }
      // A late history refresh must not overwrite this selection's result.
      refreshRequest?.abort();
      refreshRequest = null;
      starting = true;
      render();
      function failed(reason) {
        starting = false;
        // Keep the draw, replay slot and handover together. Never resend /choose
        // without an explicit click, even when the response was lost.
        if (reason === "stale" || reason === "catalogue") catalogueError = reason;
        retry = {slot, round, reason: launchErrors.has(reason) ? reason : "unavailable"};
        if (!catalog.hidden && round?.mode !== "challenge") {
          chosen = routes[track].includes(slot) ? slot : idOf(slot);
          if (!routes[track].includes(chosen)) track = "all";
        }
        if (desk) window.dispatchEvent(new Event("returndesk"));
        if (catalog.hidden) show(true);
        else render();
        begin.focus({preventScroll:true});
        $("#launch-error").scrollIntoView({block:"nearest"});
        if (reason === "limit") openContainers(true);
      }
      if (desk) {
        const detail = {};
        window.dispatchEvent(new CustomEvent("leavedesk", {detail}));
        await detail.closed;
      }
      const result = await exchange(transfer ? {case:slot,shift:true} : {case:slot});
      if (typeof result.desk !== "string" || !/^[a-f0-9]{32}$/.test(result.desk)) return failed(result.error);
      // A fresh document drops all old shell output, event handlers and evidence.
      history.replaceState({desk:result.desk, track, round, parked:parkedRounds(id, advancing),
        questions:!round && middleOf(track, slot)}, "", "/");
      location.reload();
    }
    back.onclick = () => show(catalog.hidden);
    begin.onclick = () => {
      if (catalogueError === "catalogue") return refresh();
      return retry ? choose(retry.slot, retry.round) : choose();
    };
    $("#repeat-lab").onclick = () => choose(idOf(chosen) + ":repeat");
    $("#jump-list").onclick = () => {
      rows.get(chosen).focus({preventScroll:true});
      rows.get(chosen).scrollIntoView({block:"center"});
    };
    window.addEventListener("keydown", event => {
      // Let the browser dismiss the topmost dialog before leaving the catalogue.
      if (event.key === "Escape" && !event.defaultPrevented && !event.repeat &&
          desk && !catalog.hidden && !starting && !document.querySelector("dialog[open]")) show(false);
    });
    window.addEventListener("languagechange", render);
    window.addEventListener("practicechange", () => {
      retry = null;
      if (!catalog.hidden && window.walkthrough.guided() && again(chosen)) chosen = idOf(chosen);
      render();
    });
    if (!desk) show(true);
    else render();
    async function refresh() {
      refreshRequest?.abort();
      const request = refreshRequest = new AbortController();
      const timer = setTimeout(() => request.abort(), 4000);
      if (catalogueError === "catalogue") render();
      try {
        const response = await fetch("/library", {
          headers: {Authorization:"Bearer " + token}, credentials:"omit", cache:"no-store",
          referrerPolicy:"no-referrer", redirect:"error", signal:request.signal
        });
        if (response.status === 401 || response.status === 403) {
          if (request === refreshRequest) catalogueError = "stale";
          return;
        }
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (request !== refreshRequest) return;
        if (!library && desk && catalog.hidden) {
          chosen = data.active + (data.repeat ? ":repeat" : "");
          if (!routes[track].includes(chosen)) {
            track = "all";
            chosen = data.active;
          }
        }
        // Mode eligibility and replay history consider both live and paused labs.
        library = {...data, running:[...data.running, ...(data.paused || [])]};
        if (retry?.reason === "limit" && (library.used ?? library.running.length + library.blocked.length) < library.limit) {
          retry.reason = "";
        }
        window.catalogueSession = data.session;
        window.replaying = data.repeat;
        catalogueError = "";
      } catch {
        if (request === refreshRequest) catalogueError = "catalogue";
      } finally {
        clearTimeout(timer);
        if (request === refreshRequest) {
          refreshRequest = null;
          render();
        }
      }
    }
    refresh().then(() => {
      if (reopen && !desk && library) {
        const {selected, pauseFailed} = history.state;
        history.replaceState({choose:token, track, parked:history.state.parked}, "", "/");
        if (routes[track].includes(selected)) chosen = selected;
        render();
        openContainers(false, pauseFailed);
      }
    });
    return !desk;
  };
})();
