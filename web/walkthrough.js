"use strict";

// Guidance uses only the published case, redacted timeline and measured verdict.
// The terminal stream is not a source of learning analytics or a grading signal.
window.walkthrough = (() => {
  const local = (en, ru) => window.ui.lang === "ru" ? ru : en;
  const preference = "breakfix_practice";
  const initialMode = () => {
    try {
      const mode = document.cookie.match(/(?:^|;\s*)breakfix_practice=(guided|solo)(?:;|$)/)?.[1]
        || localStorage.getItem(preference);
      if (mode === "guided" || mode === "solo") return mode === "guided";
    } catch {}
    return Boolean(window.startChooser);
  };
  let guided;
  function setMode(value) {
    guided = value;
    const mode = value ? "guided" : "solo";
    try { localStorage.setItem(preference, mode); } catch {}
    try { document.cookie = preference + "=" + mode + "; SameSite=Strict; Path=/; Max-Age=31536000"; } catch {}
    window.dispatchEvent(new Event("practicechange"));
  }

  function listen(render) {
    window.addEventListener("practicechange", render);
    window.addEventListener("languagechange", render);
    render();
  }

  function choose() {
    guided = initialMode();
    $("#with-steps").onclick = () => setMode(true);
    $("#on-my-own").onclick = () => setMode(false);
    listen(() => {
      $("#practice-options").setAttribute("aria-label", local("Practice mode", "Режим тренировки"));
      $("#with-steps span").textContent = local("Guided", "По шагам");
      $("#on-my-own span").textContent = local("Independent", "Самостоятельно");
      $("#with-steps").setAttribute("aria-pressed", String(guided));
      $("#on-my-own").setAttribute("aria-pressed", String(!guided));
      $("#mode-help").textContent = guided
        ? local("Get one command at a time and learn to read the output.",
          "На каждом шаге покажем команду и объясним, что искать в ответе.")
        : local("Choose your own path. Hints stay available on request.",
          "Вы сами ведёте расследование. Подсказки можно открыть в любой момент.");
    });
  }

  function verify(data) {
    const changed = data.timeline.findLast(event => event.kind === "edit" || event.kind === "reload");
    const saved = changed?.kind === "edit" && data.status !== "restored";
    const failed = data.latest?.passed === false;
    return {
      command: "check",
      en: [
        "Test your explanation",
        saved ? "A file was saved. Check the service log for evidence that the running process read it. Test the customer path again."
          : "Make one change based on your observations. Run check and compare the customer response with your first result.",
        failed ? "The latest check is still open. Did the symptom change? Compare a fresh request with the latest log entries before another edit."
          : "Use guide for editing tools. If a service reads its settings at startup, how will you tell whether it applied your change?"
      ],
      ru: [
        "Проверьте свою версию",
        saved ? "Файл сохранён. Поищите в журнале признаки того, что процесс прочитал его. Снова проверьте запрос клиента."
          : "Измените что-то одно на основе наблюдений. Запустите check и сравните ответ клиенту с первым результатом.",
        failed ? "Последняя проверка не прошла. Изменился ли симптом? Перед следующей правкой сопоставьте новый запрос с последними записями в журнале."
          : "Команда guide покажет инструменты для правки. Если сервис читает настройки при запуске, как убедиться, что он применил изменение?"
      ]
    };
  }

  function debrief(data) {
    const ticket = INCIDENTS[data.case];
    return {
      command: "review",
      en: ["Explain the recovery", "The service checks passed. What did you observe that ruled out the closest alternative?", ticket.review],
      ru: ["Объясните результат", "Сервис прошёл проверки. Какое наблюдение помогло вам исключить другую возможную причину?", window.RU_CASES[data.case].review]
    };
  }

  function observation(data, command) {
    // The timeline groups requests by route, so never claim a match on an ID or body.
    const request = command.match(/^http (?:(GET|POST) )?(\d+)\/([a-z]+)/);
    if (!request) return "";
    const route = (request[1] || "GET") + " :" + request[2] + "/" + request[3] + " · ";
    const probe = data.timeline.findLast(e => e.kind === "probe" && e.text.startsWith(route));
    if (!probe) return "";
    return local("Last ", "Последний ") + probe.text;
  }

  function mount(terminal) {
    if (guided === undefined) guided = initialMode();
    const toggle = element("button");
    toggle.id = "guide-toggle";
    toggle.setAttribute("role", "switch");
    toggle.setAttribute("aria-controls", "walkthrough");
    toggle.append(icon("book"), element("span"), element("i"));
    $("#language").before(toggle);
    const bench = element("div");
    bench.id = "bench";
    const panel = $("#console");
    panel.before(bench);
    bench.append($("#steps-template").content.cloneNode(true), panel);
    const box = $("#walkthrough");
    const next = $("#step-next");
    const back = $("#step-back");
    const explain = $("#step-explain");
    let last, index = 0, expanded = false, command = "", key;
    function navigate(value) {
      index = value;
      expanded = false;
      try { sessionStorage.setItem(key, String(index)); } catch {}
      render();
    }

    function render() {
      toggle.setAttribute("aria-checked", String(guided));
      toggle.querySelector("span").textContent = local("Guided mode", "По шагам");
      box.hidden = !guided || !last;
      document.body.classList.toggle("guided", !box.hidden);
      if (box.hidden) return;
      const steps = window.LESSONS[last.case];
      const count = steps.length + 1;
      const recovered = last.status === "restored" && last.latest?.passed;
      const step = recovered ? debrief(last) : steps[index] || verify(last);
      const [title, watch, clue] = step[window.ui.lang];
      command = step.command;
      const progress = (index + 1) + local(" of ", " из ") + count;
      $("#step-position").textContent = recovered ? local("Restored", "Восстановлено") : local("Step ", "Шаг ") + progress;
      $("#step-title").textContent = title;
      $("#step-watch").textContent = watch;
      $("#step-command code").textContent = command;
      $("#step-command span").textContent = local("Insert", "Вставить");
      $("#step-command").title = local("Insert at the cursor. Press Enter to run.", "Вставить в строку. Нажмите Enter для запуска.");
      $("#step-response").textContent = observation(last, command) ||
        local("Press Enter to run", "Для запуска нажмите Enter");
      $(".step-controls").hidden = !!recovered;
      back.setAttribute("aria-label", local("Previous step", "Предыдущий шаг"));
      back.disabled = index === 0;
      next.querySelector("span").textContent = index === count - 1
        ? local("First step", "К началу") : local("Next step", "Дальше");
      next.querySelector("use").setAttribute("href", index === count - 1 ? "#again" : "#arrow");
      explain.querySelector("span").textContent = expanded ? local("Show less", "Свернуть")
        : recovered ? local("Reflect", "Разбор") : local("Look closer", "На что смотреть");
      explain.setAttribute("aria-expanded", String(expanded));
      $("#step-clue").hidden = !expanded;
      $("#step-clue").textContent = expanded ? clue : "";
    }

    toggle.onclick = () => setMode(!guided);
    back.onclick = () => { if (index) navigate(index - 1); };
    next.onclick = () => navigate((index + 1) % (window.LESSONS[last.case].length + 1));
    explain.onclick = () => { expanded = !expanded; render(); };
    $("#step-command").onclick = () => terminal.insert(command);
    listen(render);
    return {
      update(data) {
        if (!Object.hasOwn(window.LESSONS, data.case)) return;
        if (!last) {
          key = "breakfix_step_" + data.case;
          try {
            const saved = Number(sessionStorage.getItem(key));
            if (Number.isInteger(saved) && saved >= 0 && saved <= window.LESSONS[data.case].length) index = saved;
          } catch {}
        }
        if (last?.status !== data.status && (data.status === "restored" || last?.status === "restored")) expanded = false;
        last = data;
        render();
      }
    };
  }

  return {choose, mount};
})();
