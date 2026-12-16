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
    state: ["receipt", "billing", "writers"],
    surge: ["drain", "backlog", "canary"],
    edgeops: ["clients", "cutover", "storage"],
    consistency: ["profile", "report", "rollback"],
    ai: ["inference", "evals", "copilot"],
    first: ["checkout", "uploads", "checkout:repeat"],
    reply: ["returns", "delivery", "papers"],
    signals: ["alerts", "latency", "retries"],
    recovery: ["probes", "deploy", "ledger"],
    edge: ["stock", "coupon", "rollout"]
  };
  const idOf = slot => slot.split(":")[0];
  const again = slot => slot.endsWith(":repeat");
  const trackNames = {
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
    state: ["Follow a shipment across a restart, reconcile a bill and investigate blocked writes.",
      "Проследите отправку после перезапуска, сверьте счёт и исследуйте блокировку записи."],
    surge: ["Take a replica out of service, drain a queue and assess a canary release.",
      "Выведите реплику из обслуживания, разберите очередь и оцените пробную версию."],
    edgeops: ["Investigate client compatibility, connection lifetime and storage limits.",
      "Исследуйте совместимость клиентов, время жизни соединений и ограничения хранилища."],
    consistency: ["Follow a write, validate a metric and protect data during a rollback.",
      "Проследите запись, проверьте метрику и сохраните данные при откате."],
    ai: ["Measure inference costs, evaluate model releases and review AI advice on offline traces.",
      "Оцените стоимость инференса, качество новой модели и советы ИИ на локальных данных."],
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
    let library, problem = "", starting = false, chosen = "checkout";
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
    let returnMode, returnTrack;
    const historyPanel = $("#attempts");
    const views = () => window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
    const slotLabel = slot => again(slot) ? pick("Independent replay", "Самостоятельный повтор") : views()[slot].title;
    const drawModes = window.bgcModes?.catalogue({
      info: () => ({library, starting, selected:chosen, cases:routes.all}),
      launch:choose,
      select(id) {
        if (!historyPanel.hidden) $("#open-history").click();
        $("#tracks [data-track=all]").click();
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
        return li;
      }));
    }
    $("#open-history").onclick = () => {
      historyPanel.hidden = !historyPanel.hidden;
      $("#open-history").setAttribute("aria-expanded", String(!historyPanel.hidden));
      drawHistory();
    };
    for (const id of Object.keys(routes)) {
      if ([...$("#tracks").children].some(button => button.dataset.track === id)) continue;
      const button = element("button");
      button.dataset.track = id;
      $("#tracks").append(button);
    }
    const compactPath = element("select");
    compactPath.id = "path-compact";
    $("#tracks").before(compactPath);
    compactPath.onchange = () => $("#tracks").children[compactPath.selectedIndex]?.click();
    for (const button of $("#tracks").children) {
      const option = element("option");
      option.value = button.dataset.track;
      compactPath.append(option);
      button.onclick = () => {
        if (starting) return;
        track = button.dataset.track;
        const path = routes[track];
        chosen = track === "all" ? idOf(chosen) :
          path.find(slot => !completed(slot) && (!again(slot) || canRepeat(idOf(slot)))) || path[0];
        if (track === "first" && chosen === "checkout") window.walkthrough.setMode(true);
        if (again(chosen) || (track !== "all" && path.indexOf(chosen) === 2)) window.walkthrough.setMode(false);
        if (library && problem !== "stale") problem = "";
        render();
      };
    }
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
        if (again(slot) || (track !== "all" && routes[track].indexOf(slot) === 2)) window.walkthrough.setMode(false);
        if (library && problem !== "stale") problem = "";
        render();
        if (!compact.matches) $("#selected-lab").scrollTop = 0;
        if (compact.matches) {
          $("#selected-lab").focus({preventScroll:true});
          $("#selected-lab").scrollIntoView({block:"start"});
        }
      };
      row.addEventListener("keydown", event => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const path = routes[track];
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
      const id = idOf(chosen);
      const guided = window.walkthrough.guided() && !again(chosen);
      const middle = track !== "all" && routes[track].indexOf(chosen) === 1;
      const running = library?.running || [];
      const blocked = library?.blocked || [];
      const suffix = library?.session && library.session !== "main" ? " --session " + library.session : "";
      const texts = window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
      const levels = pick(["", "Beginner", "Intermediate", "Advanced"], ["", "Начальный", "Средний", "Продвинутый"]);
      const selected = texts[id];
      const returning = chosen === current;
      const switching = current && !returning;
      const txt = text;
      drawHistory();
      drawModes?.();
      const pathLabel = pick("Practice paths", "Учебные маршруты");
      $("#tracks").setAttribute("aria-label", pathLabel);
      compactPath.setAttribute("aria-label", pathLabel);
      compactPath.disabled = starting;
      for (const option of compactPath.options) option.textContent = pick(...trackNames[option.value]);
      compactPath.value = track;
      for (const button of $("#tracks").children) {
        const name = button.dataset.track;
        button.textContent = pick(...trackNames[name]);
        button.setAttribute("aria-pressed", String(name === track));
        button.disabled = starting;
      }
      const path = routes[track];
      $("#track-desc").hidden = track === "all";
      if (track !== "all") {
        const progress = path.filter(completed).length;
        const done = progress === path.length;
        const reflection = track === "first" ?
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
      txt("#position", pick("Selected ", "Выбрано ") + position + " / " + path.length);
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
      txt("#target-title", pick("Your goal", "Ваша цель"));
      txt("#preview-target", selected.goal);
      txt("#preview-scope", scope(id));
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
        "Switching ends the current shell and its jobs. Files and timeline stay in the running lab.",
        "При переходе текущая оболочка и её задачи завершатся. Файлы и хронология останутся в запущенной лаборатории."));
      const errors = {
        busy: pick("Another tab is using Bash. Close that connection and retry.",
          "Терминал занят другой вкладкой. Отключите её и попробуйте снова."),
        unavailable: pick("Could not open this lab. Check Docker and run ./bgc status on the host.",
          "Не удалось открыть задание. Проверьте Docker и выполните ./bgc status на компьютере."),
        baseline: pick("The initial failure could not be verified. Check ./bgc status on the host.",
          "Не удалось подтвердить исходный сбой. Выполните ./bgc status на компьютере."),
        stale: pick("This link has expired. In your host terminal run ",
          "Связь потеряна. В терминале компьютера снова запустите ") + "./bgc --web" + suffix
      };
      const needsFirst = again(chosen) && !canRepeat(id);
      const older = library?.older[chosen];
      const error = problem || (blocked.includes(chosen) ? "unavailable" : needsFirst ? "locked" : "");
      errors.locked = pick("Restore checkout first. Your original files will stay available.",
        "Сначала восстановите Checkout. Файлы первой попытки сохранятся.");
      txt("#launch-error", older ?
        pick("Lab build " + older + " belongs to another version. Reopen that copy to export evidence. Start separately with ",
             "Сборка " + older + " относится к другой версии. Для экспорта откройте прежнюю копию. Начните отдельно через ") +
          "./bgc --web --session practice-new" : errors[error] || "");
      const replay = $("#repeat-lab");
      replay.hidden = again(chosen) || !canRepeat(id);
      replay.disabled = starting || problem === "stale" || blocked.includes(id + ":repeat");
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
      begin.disabled = needsFirst || starting || !library || problem === "stale" || blocked.includes(chosen);
      back.disabled = starting;
      begin.setAttribute("aria-busy", String(starting));
      txt("#begin-lab span", starting ? pick("Opening Bash…", "Открываем Bash…") :
        problem === "stale" || blocked.includes(chosen) ? pick("Unavailable", "Недоступно") :
        !library ? pick("Connecting…", "Подключаемся…") :
        needsFirst ? pick("Finish checkout first", "Сначала пройдите Checkout") :
        returning ? pick("Back to Bash", "К терминалу") :
        running.includes(chosen) ? pick("Resume lab", "Продолжить") :
        switching ? pick("Switch lab", "Перейти к заданию") : pick("Start lab", "Начать тренировку"));
      if (!catalog.hidden) document.title = pick("Choose a lab", "Выбор тренажёра") + " · Bad Gateway Club";
    }

    function show(open) {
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
          chosen = active();
          if (!routes[track].includes(chosen)) {
            track = "all";
            chosen = idOf(chosen);
          }
          refresh();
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
    function failed(reason) {
      starting = false;
      problem = reason;
      render();
      if (desk) {
        window.dispatchEvent(new Event("returndesk"));
        if (catalog.hidden) show(true);
      }
    }
    function choose(slot = chosen, round = null) {
      if (!library || starting) return;
      if (again(slot)) window.walkthrough.setMode(false, !round);
      if (slot === active()) {
        show(false);
        if (round) window.bgcModes?.setRound(round);
        return;
      }
      if (desk) window.dispatchEvent(new Event("leavedesk"));
      starting = true;
      problem = "";
      render();
      const channel = new WebSocket("ws://" + location.host + "/choose");
      channel.onopen = () => channel.send(JSON.stringify({token, case: slot}));
      channel.onclose = () => failed("stale");
      channel.onmessage = event => {
        channel.onclose = null;
        channel.close();
        const result = JSON.parse(event.data);
        if (!/^[a-f0-9]{32}$/.test(result.desk)) return failed(result.error || "unavailable");
        // A fresh document drops all old shell output, event handlers and evidence.
        history.replaceState({desk:result.desk, track, round,
          questions:!round && track !== "all" && routes[track].indexOf(slot) === 1}, "", "/");
        location.reload();
      };
    }
    back.onclick = () => show(catalog.hidden);
    begin.onclick = () => choose();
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
      if (!catalog.hidden && window.walkthrough.guided() && again(chosen)) chosen = idOf(chosen);
      render();
    });
    if (!desk) show(true);
    else render();
    function refresh() {
      return fetch("/library", {headers: {Authorization:"Bearer " + token}, credentials:"omit",
      cache:"no-store", referrerPolicy:"no-referrer", redirect:"error"}).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(data => {
      if (!library && desk) {
        chosen = data.active + (data.repeat ? ":repeat" : "");
        if (!routes[track].includes(chosen)) {
          track = "all";
          chosen = data.active;
        }
      }
      library = data;
      window.catalogueSession = data.session;
      window.replaying = data.repeat;
      render();
    }).catch(() => { problem = "stale"; render(); });
    }
    refresh();
    return !desk;
  };
})();
