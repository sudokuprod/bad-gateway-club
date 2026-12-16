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
    events: [3, "Repeat the request. Which number keeps changing between responses?",
      "Повторите запрос. Какое число меняется от ответа к ответу?"],
    delivery: [3, "Compare the two shipment records. Which fields match and which are different?",
      "Сравните две записи об отправке. Какие поля совпадают, а какие различаются?"],
    returns: [3, "Use logs to follow one request. How many services recorded it?",
      "Проследите путь одного запроса с помощью logs. Сколько сервисов его записали?"]
  };
  const pick = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const firstMove = id => pick(labs[id][1], labs[id][2]);

  window.showFirstStep = function(data) {
    if (!labs[data.case] || data.latest || data.status !== "open") return;
    label("#check-help", () => pick(
      "Click the command under Bash and press Enter. ", "Нажмите на команду под терминалом и затем Enter. ") +
      firstMove(data.case) + pick(" Use check to see your progress.", " Команда check покажет результат."));
  };

  window.startChooser = function() {
    const link = location.hash.match(/^#choose=([a-f0-9]{32})$/);
    const desk = !location.hash && history.state?.desk;
    const token = link?.[1] || desk || (!location.hash && history.state?.choose);
    if (!/^[a-f0-9]{32}$/.test(token)) return false;
    if (link) history.replaceState({choose: token}, "", "/");
    const theme = history.state?.theme;
    if (theme && theme !== document.documentElement.dataset.theme) $("#theme").click();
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
    for (const id of Object.keys(labs)) {
      const row = element("button");
      row.dataset.case = id;
      row.setAttribute("aria-controls", "selected-lab");
      const bars = element("span");
      bars.className = "difficulty";
      bars.dataset.level = labs[id][0];
      bars.setAttribute("aria-hidden", "true");
      bars.append(element("i"), element("i"), element("i"));
      const level = element("span");
      level.className = "level";
      level.append(bars, element("span"));
      row.append(icon(id), element("strong"), element("small"), level);
      row.onclick = () => {
        if (starting) return;
        chosen = id;
        if (library && problem !== "stale") problem = "";
        render();
        if (compact.matches) {
          $("#selected-lab").focus({preventScroll:true});
          $("#selected-lab").scrollIntoView({block:"start"});
        }
      };
      rows.set(id, row);
      $("#lab-rows").append(row);
    }

    function render() {
      const current = library?.active;
      const running = library?.running || [];
      const blocked = library?.blocked || [];
      const suffix = library?.session && library.session !== "main" ? " --session " + library.session : "";
      const texts = window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
      const levels = pick(["", "Beginner", "Intermediate", "Advanced"], ["", "Начальный", "Средний", "Продвинутый"]);
      const selected = texts[chosen];
      const returning = chosen === current;
      const switching = current && !returning;
      const txt = (selector, value) => { $(selector).textContent = value; };
      txt("#all-labs span", catalog.hidden ? pick("All labs", "Все тренажёры") : pick("Back to Bash", "К терминалу"));
      txt("#catalog-title", pick("Choose a lab", "Выберите тренажёр"));
      txt("#catalog-intro", pick(
        "Pick an incident to preview the goal and your first command.",
        "Выберите инцидент, чтобы увидеть цель и первую команду."));
      txt("#jump-list span", pick("Browse all labs", "К списку заданий"));
      txt("#choices-title", pick("Incidents", "Инциденты") + " · " + rows.size);
      txt("#level-title", pick("Difficulty", "Сложность"));
      for (const [id, row] of rows) {
        row.disabled = starting;
        row.setAttribute("aria-pressed", String(chosen === id));
        row.querySelector("strong").textContent = texts[id].title;
        row.querySelector(".level span:last-child").textContent = levels[labs[id][0]];
        const note = row.querySelector("small");
        note.textContent = current === id ? pick("Current", "Открыт") :
          blocked.includes(id) ? pick("Unavailable", "Недоступен") :
          running.includes(id) ? pick("Resume", "Продолжить") :
          id === "checkout" ? pick("Start here", "Для старта") : "";
        note.hidden = !note.textContent;
      }
      const title = $("#preview-title");
      const parts = selected.title.split(/(\b[45]\d\d\b)/);
      title.textContent = parts[0];
      if (parts[1]) title.append(element("em", parts[1]), parts[2]);
      txt("#preview-impact", selected.impact);
      txt("#target-title", pick("Your goal", "Ваша цель"));
      txt("#preview-target", selected.goal);
      txt("#first-title", pick("First command in Bash", "Первая команда в Bash"));
      txt("#preview-command", INCIDENTS[chosen].probe);
      txt("#preview-action", firstMove(chosen));
      $("#switch-warning").hidden = !switching;
      txt("#switch-warning", pick(
        "Switching ends the current shell and its jobs. Files and timeline stay in the running lab.",
        "При переходе текущая оболочка и её задачи завершатся. Файлы и хронология останутся в запущенной лаборатории."));
      const errors = {
        busy: pick("Another tab is using Bash. Close that connection and retry.",
          "Терминал занят другой вкладкой. Отключите её и попробуйте снова."),
        unavailable: pick("Could not open this lab. Check Docker and run ./breakfix status on the host.",
          "Не удалось открыть задание. Проверьте Docker и выполните ./breakfix status на компьютере."),
        baseline: pick("The initial failure could not be verified. Inspect the lab with ",
          "Не удалось подтвердить исходный сбой. Проверьте журнал командой ") + "./breakfix logs " + chosen + suffix,
        stale: pick("This link has expired. In your host terminal run ",
          "Связь потеряна. В терминале компьютера снова запустите ") + "./breakfix --web" + suffix
      };
      const error = problem || (blocked.includes(chosen) ? "unavailable" : "");
      txt("#launch-error", errors[error] || "");
      $("#launch-error").hidden = !error;
      begin.disabled = starting || !library || problem === "stale" || blocked.includes(chosen);
      back.disabled = starting;
      begin.setAttribute("aria-busy", String(starting));
      txt("#begin-lab span", starting ? pick("Opening Bash…", "Открываем Bash…") :
        problem === "stale" || blocked.includes(chosen) ? pick("Unavailable", "Недоступно") :
        !library ? pick("Connecting…", "Подключаемся…") :
        returning ? pick("Back to Bash", "К терминалу") :
        running.includes(chosen) ? pick("Resume lab", "Продолжить") :
        switching ? pick("Switch lab", "Перейти к заданию") : pick("Start lab", "Начать тренировку"));
      if (!catalog.hidden) document.title = pick("Choose a lab", "Выбор тренажёра") + " · Breakfix";
    }

    function show(open) {
      catalog.hidden = !open;
      document.body.classList.toggle("browsing", open);
      $(".sheet").inert = open;
      $(".skip").hidden = open;
      if (open) {
        if (library?.active) chosen = library.active;
        render();
        window.scrollTo(0, 0);
        $("#catalog-title").focus({preventScroll:true});
      } else {
        document.title = $("#title").textContent + " · Breakfix";
        render();
        $("#terminal textarea")?.focus({preventScroll:true});
      }
    }
    function failed(reason) {
      starting = false;
      problem = reason;
      render();
      if (desk) window.dispatchEvent(new Event("returndesk"));
    }
    function choose() {
      if (!library || starting) return;
      if (chosen === library.active) return show(false);
      if (desk) window.dispatchEvent(new Event("leavedesk"));
      starting = true;
      problem = "";
      render();
      const channel = new WebSocket("ws://" + location.host + "/choose");
      channel.onopen = () => channel.send(JSON.stringify({token, case: chosen}));
      channel.onclose = () => failed("stale");
      channel.onmessage = event => {
        channel.onclose = null;
        channel.close();
        const result = JSON.parse(event.data);
        if (!/^[a-f0-9]{32}$/.test(result.desk)) return failed(result.error || "unavailable");
        // A fresh document drops all old shell output, event handlers and evidence.
        history.replaceState({desk:result.desk, theme:document.documentElement.dataset.theme}, "", "/");
        location.reload();
      };
    }
    back.onclick = () => show(catalog.hidden);
    begin.onclick = choose;
    $("#jump-list").onclick = () => {
      rows.get(chosen).focus({preventScroll:true});
      $("#choices").scrollIntoView({block:"start"});
    };
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && desk && !catalog.hidden && !starting) show(false);
    });
    window.addEventListener("languagechange", render);
    if (!desk) show(true);
    else render();
    fetch("/library", {headers: {Authorization:"Bearer " + token}, credentials:"omit",
      cache:"no-store", referrerPolicy:"no-referrer", redirect:"error"}).then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(data => {
      library = data;
      if (desk) chosen = data.active;
      render();
    }).catch(() => { problem = "stale"; render(); });
    return !desk;
  };
})();
