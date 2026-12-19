"use strict";

// Bind only interface labels. Never translate terminal bytes, command examples,
// log lines, notes or imported files by walking the rendered application.
(() => {
  const russian = {
    "Not run": "Без замера",
    "Full recovery target": "Все условия проверки",
    "Demo": "Демо",
    "Start with guidance": "Запуск с наставником",
    "Start this lab directly": "Сразу открыть это задание",
    "Find an incident": "Найти инцидент",
    "No matches. Try an HTTP code or a service name.": "Ничего не найдено. Попробуйте код HTTP или название сервиса.",
    "Compare responses": "Сравнить ответы",
    "Compare settings": "Сверить настройки",
    "Read proxy log": "Посмотреть лог прокси",
    "Check listeners": "Проверить порты",
    "Recorded session · no Docker": "Запись сеанса · без Docker",
    "Both requests reached the same port. What did the proxy have to do only for /orders?": "Оба запроса пришли на один порт. Какой дополнительный шаг сделал прокси для /orders?",
    "Would you ship this model?": "Выпускать эту модель?",
    "Practice with synthetic results. Each language needs four distinct examples and at least 75% success.": "Учебный пример. Для каждого языка нужны хотя бы четыре разных примера и не менее 75% успехов.",
    "Compare languages": "Сравнить языки",
    "Ship": "Выпустить",
    "Hold": "Остановить",
    "Try the other release": "Проверить другую версию",
    "Correct.": "Верно.",
    "Check the threshold.": "Сверьте порог.",
    "Both languages pass at 8/10. The release meets the threshold.": "На обоих языках прошли 8 из 10 примеров. Версия проходит порог.",
    "Only 6/10 Russian examples passed. The combined score hides the regression.": "На русском прошли только 6 из 10 примеров. Общая доля скрыла падение качества.",
    "Skip to incident": "К инциденту",
    "Incident desk": "Пульт дежурного",
    "Language": "Язык",
    "Interface language": "Язык интерфейса",
    "Toggle dark theme": "Тёмная тема",
    "Service rollout": "Обновление сервиса",
    "Document processing": "Обработка документов",
    "Error alerts": "Оповещения об ошибках",
    "Latency report": "Отчёт о задержках",
    "Quote provider": "Расчёт цены",
    "Worker health": "Состояние процесса",
    "Deployment jobs": "Задания выкладки",
    "Payment ledger": "Платёжная база",
    "Coupon validation": "Проверка купона",
    "Copy catalogue command": "Скопировать команду открытия каталога",
    "Shell closed": "Оболочка закрыта",
    "Open the catalogue, select this lab and choose Resume replay.": "Откройте каталог, выберите это задание и нажмите «Продолжить повтор».",
    "Terminal in use": "Терминал занят",
    "Cold start has not run yet. Resolve the open checks first.": "Повторный запуск ещё не проверялся. Сначала пройдите текущие проверки.",
    "Rejoin this lab from your computer’s terminal.": "Вернуться в это задание из терминала компьютера можно командой ниже.",
    "Or open all labs and your practice history.": "Или откройте все задания и историю попыток.",
    "Import report": "Импорт отчёта",
    "Drop one lab report here": "Перетащите сюда один отчёт лаборатории",
    "Copy resume command": "Скопировать команду для возврата",
    "Reconnect": "Переподключиться",
    "Incident selection": "Выбор инцидента",
    "Choose incident": "Выбрать инцидент",
    "Incidents": "Инциденты",
    "After checkout": "После заказа",
    "What could cause the same symptom in a different service?": "Что могло вызвать такой же сбой в другом сервисе?",
    "Practice mode": "Режим тренировки",
    "Interactive demo": "Демо",
    "Linux lab": "Лаборатория Linux",
    "Run in the project folder": "Запустите в папке проекта",
    "Copy start command": "Скопировать команду запуска",
    "Copy": "Скопировать",
    "Copied": "Скопировано",
    "Copied start command": "Скопировано в буфер обмена",
    "Copied catalogue command": "Скопировано в буфер обмена",
    "Open Bash, timeline and checks in one browser tab": "Открыть Bash, хронологию и проверки в одной вкладке",
    "The launcher checks your setup, builds the lab if needed and opens Bash. It asks before downloading the pinned Python image.":
      "Скрипт проверит окружение, при необходимости соберёт лабораторию и откроет Bash. Перед загрузкой образа Python запросит разрешение.",
    "Requirements and first download": "Требования и первая загрузка",
    "Use Python 3.11+ and a local Docker Engine on macOS or Linux. Run":
      "Нужны Python 3.11+ и локальный Docker Engine на macOS или Linux. Выполните",
    "to inspect your setup. To fetch the image yourself, run this once.":
      "для проверки окружения. Чтобы самостоятельно загрузить образ, один раз выполните команду ниже.",
    "Optional Docker download": "Ручная загрузка образа Docker",
    "Copy download command": "Скопировать команду загрузки",
    "Recovery target": "Что нужно восстановить",
    "First probe in Bash": "Первая команда в Bash",
    "Review in Bash": "Разбор в Bash",
    "Copy first probe": "Скопировать первую команду",
    "Both checkouts returned 502. Match each log entry to a shift. Which request reached the application?": "Оба раза клиент получил 502. Какая запись относится к первому дежурству, а какая ко второму? В каком случае запрос дошёл до приложения?",
    "The proxy could not open a connection.": "Прокси не удалось установить соединение.",
    "Orders accepted the connection, then closed it before replying.": "Сервис заказов принял соединение и закрыл его до отправки ответа.",
    "Copy review command": "Скопировать команду разбора",
    "Show a hint": "Подсказка",
    "Show hints": "Подсказки",
    "Hide hints": "Скрыть подсказки",
    "Next hint": "Ещё подсказка",
    "Recorded checkout investigation": "Запись расследования сбоя при оформлении заказа",
    "Recorded Linux session": "Запись сеанса Linux",
    "Request path": "Путь запроса",
    "Customer": "Клиент",
    "Order failed": "Сбой заказа",
    "Proxy": "Прокси",
    "Bad gateway": "Ошибка 502",
    "Orders": "Заказы",
    "Unknown": "Нет данных",
    "Recorded command and output": "Запись команды и вывода",
    "What would you inspect?": "Что проверите?",
    "Choose a recorded probe": "Выберите команду из записи",
    "Which change would you apply?": "Что измените?",
    "Keep investigating": "Продолжить расследование",
    "Order verified": "Заказ проверен",
    "Try it in the Linux lab": "Попробовать в Linux",
    "Demo activity": "Действия в демо",
    "Propose a fix": "Выбрать решение",
    "Get a hint": "Подсказка",
    "Try another 502": "Другой случай 502",
    "Verify five orders through the proxy. The saved settings must also work on a fresh start.":
      "Проверьте пять заказов через прокси. Сохранённые настройки должны работать и после перезапуска.",
    "Interrupt the current command": "Прервать текущую команду",
    "Interrupt command with Ctrl C": "Прервать команду с помощью Ctrl C",
    "Clear terminal scrollback": "Очистить историю вывода терминала",
    "Clear": "Очистить",
    "Expand terminal": "Развернуть терминал",
    "Restore terminal size": "Вернуть прежний размер терминала",
    "Interactive Linux terminal": "Интерактивный терминал Linux",
    "Terminal": "Терминал",
    "Insert": "Вставить",
    "Insert at the cursor. Press Enter to run.": "Вставить в строку. Для запуска нажмите Enter.",
    "Insert guide": "Вставить guide",
    "Insert check": "Вставить check",
    "Previous": "Назад",
    "Next": "Вперёд",
    "Shift timeline": "Хронология",
    "Show latest": "К новым",
    "Lab activity, newest first": "События лаборатории, сначала новые",
    "Read-only. Run commands in your lab terminal.": "Только просмотр. Команды вводите в терминале лаборатории.",
    "Back to ticket": "К заявке",
    "Recovery checks": "Проверки",
    "Sample run": "Пример",
    "Initial": "До",
    "Restored": "Восстановлено",
    "Back to sample": "К примеру",
    "Run": "Введите",
    "in Bash at any time. The lab also checks after a reload or a change to settings or permissions.":
      "в Bash в любой момент. Лаборатория также запускает проверку после перезагрузки сервиса, изменения настроек или прав.",
    "Recovery checks and observations": "Проверки восстановления и наблюдения",
    "Result": "Итог",
    "Check": "Проверка",
    "Evidence": "Наблюдения",
    "Report activity": "События из отчёта",
    "Field notes": "Заметки",
    "Expand all lines": "Показать все строки",
    "Limit height": "Свернуть",
    "Notes": "Заметки",
    "Service logs": "Журналы сервисов",
    "Debrief": "Разбор",
    "Review your own run": "Разбор своей попытки",
    "Copy export command": "Скопировать команду экспорта",
    "Run on the host. Import the JSON from": "Выполните на хосте. Импортируйте JSON из папки",
    "or drop it here. Files stay in this tab.": "или перетащите его сюда. Файл останется в этой вкладке.",
    "Follow this shift in another terminal with": "Для наблюдения за сменой в другом терминале выполните",

    "Checkout": "Оформление заказа",
    "Shipping quotes": "Расчёт доставки",
    "Stock reservations": "Резерв товара",
    "Export storage": "Хранилище",
    "Event collection": "Сбор событий",
    "Order delivery": "Отгрузка",
    "Uploads": "Загрузка файлов",
    "Print queue": "Очередь печати",
    "Store prices": "Цены в магазине",
    "Returns": "Возвраты",
    "Shift started": "Начало смены",
    "Probe": "Запрос",
    "Hint": "Подсказка",
    "Field note": "Заметка",
    "File saved": "Файл сохранён",
    "Reload": "Перезагрузка",
    "Check unavailable": "Проверка недоступна",
    "Hide diagnostics": "Скрыть подробности",
    "Reveal diagnostic checks": "Показать все проверки",
    "All passed": "Всё пройдено",
    "Open": "Не решено",
    "Pass": "Успех",
    "Fail": "Сбой",
    "Imported session": "Сеанс из отчёта",
    "No notes in this report.": "В отчёте нет заметок.",
    "No logs in this report.": "В отчёте нет журналов.",
    "Choose a complete breakfix/v1 JSON report created with ./bgc export.":
      "Выберите полный отчёт breakfix/v1 в формате JSON. Его создаёт команда ./bgc export.",
    "Choose one JSON report at a time.": "Выберите один JSON-отчёт.",
    "Choose a report smaller than 2 MiB.": "Выберите отчёт меньше 2 МиБ.",
    "Reading report.": "Читаем отчёт.",
    "Invalid JSON. Choose a report from ./bgc export.": "Некорректный JSON. Выберите отчёт из ./bgc export.",
    "Could not read the file. Choose it again.": "Не удалось прочитать файл. Выберите его ещё раз.",
    "Clipboard access is unavailable. Use Ctrl+C or Command+C to copy the selection.":
      "Буфер обмена недоступен. Скопируйте выделенный текст через Ctrl+C или Command+C.",
    "Demo completed. Order verified.": "Демо завершено. Заказ проверен.",
    "Interactive demo. Choose a recorded probe to investigate the order failure.":
      "Интерактивное демо. Выберите команду из записи, чтобы разобраться, почему заказ не прошёл.",
    "Customer request": "Запрос клиента",
    "Proxy health": "Состояние прокси",
    "Proxy log": "Журнал прокси",
    "Listeners": "Открытые порты",
    "Orders API": "API заказов",
    "Service settings": "Настройки сервисов",
    "Match the upstream port to the orders listener": "Указать порт сервиса заказов в настройках прокси",
    "Match the forwarded host to the orders service": "Передавать в Host имя сервиса заказов",
    "Reload the proxy with its current settings": "Перезагрузить прокси с текущими настройками",
    "Five new orders verified. A fresh service also accepted a new order.":
      "Проверены пять новых заказов. После перезапуска сервис тоже принял новый заказ.",
    "Health 200": "Статус 200",
    "Direct 200": "Ответ 200",
    "The customer still gets HTTP 502.": "Клиент по-прежнему получает HTTP 502.",
    "The proxy answers its own health check.": "Прокси отвечает на проверку работоспособности.",
    "Two TCP ports are listening.": "Два TCP-порта принимают соединения.",
    "The peer closed the connection.": "Удалённый сервис закрыл соединение.",
    "The connection was refused.": "В соединении отказано.",
    "Read both saved configurations.": "Прочитаны оба файла настроек.",
    "Orders responds over a direct connection.": "При прямом подключении сервис заказов отвечает.",
    "What else would you expect to see if your theory were true?": "Что ещё вы бы увидели, если бы ваша версия была верна?",
    "Choose the smallest change your observations support.": "Выберите минимальное изменение, которое можно обосновать наблюдениями.",
    "Still failing": "Сбой сохраняется",
    "That leaves the request unchanged. Which observation could rule out this fix?":
      "Запрос всё ещё завершается ошибкой. Какое наблюдение позволило бы исключить это решение?",
    "Order placed": "Заказ принят",
    "Read back": "Прочитан",
    "Applied and reloaded": "Настройки применены",
    "Recovery verified": "Восстановление подтверждено",
    "The application accepted the connection but rejected the host. A different port would have sent the request away from the healthy listener.":
      "Приложение приняло соединение, но отклонило имя хоста. При смене порта запрос перестал бы попадать в работающий сервис.",
    "The configured destination had no listener. Changing the host header would have had no effect before a connection opened.":
      "На указанном порту никто не принимал соединения. Заголовок Host передаётся только после установки соединения.",
    "Which observation ruled out the other explanation?": "Какое наблюдение исключило другую причину?",
    "Try the same incident with a different cause, or open the Linux lab to make the change yourself.":
      "Разберите другой случай с тем же симптомом или внесите изменение самостоятельно в лаборатории Linux.",
    "Checkout alert": "Сбой оформления заказа",
    "The proxy returned 502 for a new order.": "При создании заказа прокси вернул 502.",
    "Inspect a recorded request, then decide what to change.": "Изучите запись запроса и решите, что изменить.",
    "Use the next observation to test your explanation.": "Проверьте свою версию ещё одним наблюдением.",
    "Connecting…": "Подключение…",
    "Live": "На связи",
    "Lab unavailable": "Нет связи",
    "Disconnected": "Нет связи",
    "Checking…": "Проверка…",
    "Awaiting check": "Ждём проверку",
    "Previous result only": "Предыдущий результат",
    "Lab check": "Проверка",
    "Verifying the service in the lab.": "Проверяем сервис в лаборатории.",
    "No current measurement.": "Результатов пока нет.",
    "Invalid link": "Ссылка неверна",
    "Open the full local desk link from your lab terminal.": "Откройте полную локальную ссылку из терминала лаборатории.",
    "Type check in Bash to test the customer path. Changes to settings and permissions are checked automatically.":
      "Введите check в Bash, чтобы проверить запрос клиента. После изменения настроек или прав проверка запустится сама.",
    "Latest first. Type timeline for the full shift.": "Сверху новые события. Введите timeline, чтобы увидеть всю смену.",
    "No current timeline. Check the lab terminal.": "Нет данных о смене. Проверьте терминал лаборатории.",
    "Run a probe in Bash to see the result here.": "Выполните команду в Bash, чтобы увидеть здесь результат.",
    "No activity received.": "Нет данных о событиях.",
    "Updates stopped. The timeline and checks may be out of date.": "Связь прервалась. Хронология и результаты проверок могут устареть.",
    "Could not reach this lab.": "Не удалось подключиться к лаборатории.",
    "Reconnect if Bash is still open. To resume a detached shift, run this on the host.":
      "Если Bash ещё открыт, переподключитесь. Чтобы вернуться к смене, выполните команду на хосте.",
    "Check that Bash is open and use the latest link from your terminal.": "Проверьте, открыт ли Bash, и используйте последнюю ссылку из терминала.",
    "Bash closed. Check the container with ./bgc status.": "Bash закрыт. Проверьте состояние контейнера командой ./bgc status.",
    "Another tab is using this terminal.": "Терминал уже открыт в другой вкладке.",
    "The terminal disconnected.": "Связь с терминалом прервалась.",
    "Return to the first tab or close it and reconnect here.": "Вернитесь в первую вкладку или закройте её и подключитесь здесь.",
    "To rejoin, run this command on the host.": "Чтобы вернуться, выполните команду на хосте.",
    "Reconnect within 45 seconds to keep this shell, or reopen the lab from the host.":
      "Подключитесь в течение 45 секунд, чтобы сохранить сеанс Bash, или откройте лабораторию на хосте заново.",
    "Could not load incident data. Check that data.js is present or run ./bgc list in your terminal.":
      "Не удалось загрузить инциденты. Проверьте наличие data.js или выполните ./bgc list в терминале.",
    "Input too large. Paste a smaller block.": "Слишком много текста. Вставьте меньший фрагмент.",
    "Lab terminal. Shift Tab moves to the toolbar.": "Терминал лаборатории. Shift Tab переводит фокус на панель инструментов."
  };

  if (typeof INCIDENTS !== "undefined" && window.RU_CASES) {
    for (const [id, source] of Object.entries(INCIDENTS)) {
      const target = window.RU_CASES[id];
      if (!target) continue;
      for (const key of ["title", "impact", "goal", "review"]) russian[source[key]] = target[key];
      source.hints.forEach((text, i) => { russian[text] = target.hints[i]; });
    }
  }

  const setting = "breakfix_lang";
  const localDesk = location.hostname === "127.0.0.1";
  function preference() {
    // Loopback ports change on every launch, unlike a static reader's origin.
    if (localDesk) {
      try {
        const cookie = document.cookie.match(/(?:^|;\s*)breakfix_lang=(en|ru)(?:;|$)/);
        if (cookie) return cookie[1];
      } catch {}
    }
    try { return localStorage.getItem(setting) === "ru" ? "ru" : "en"; } catch { return "en"; }
  }

  let lang = preference();
  const t = english => lang === "ru" && Object.hasOwn(russian, english) ? russian[english] : english;
  const bindings = new WeakMap();

  // Only live DOM nodes retain their labels. Replacing rows in the timeline
  // releases the old renderers, including any associated measurements.
  function bind(node, source, attr = "") {
    if (typeof node === "string") node = document.querySelector(node);
    if (!bindings.has(node)) {
      bindings.set(node, new Map());
      node.dataset.localized = "";
    }
    const value = typeof source === "function" ? source : () => t(source);
    let render;
    if (attr) {
      render = () => node.setAttribute(attr, value());
    } else {
      const text = document.createTextNode("");
      node.replaceChildren(text);
      render = () => {
        const next = value();
        if (text.data !== next) text.data = next;
      };
    }
    bindings.get(node).set(attr, render);
    render();
    return node;
  }

  // Capture static English once, before the reader, reports or PTY mount.
  // Keep the text nodes themselves so nested icons and code survive a switch.
  const template = [];
  const nodes = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (nodes.nextNode()) {
    const node = nodes.currentNode;
    const source = node.data;
    const key = source.trim();
    if (!Object.hasOwn(russian, key) || node.parentElement.closest("code, pre, script, noscript, #terminal, #language")) continue;
    const sample = node.parentElement.matches("#samples [data-phase='1']");
    template.push(() => {
      if (node.isConnected) node.data = source.replace(key, () => sample && lang === "ru" ? "После" : t(key));
    });
  }
  for (const node of document.querySelectorAll("[aria-label], [title]")) {
    for (const attr of ["aria-label", "title"]) {
      const text = node.getAttribute(attr);
      if (Object.hasOwn(russian, text)) bind(node, text, attr);
    }
  }

  const buttons = document.querySelectorAll("#language [data-lang]");
  function refresh() {
    document.documentElement.lang = lang;
    for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    for (const translate of template) translate();
    for (const node of document.querySelectorAll("[data-localized]")) {
      for (const translate of bindings.get(node)?.values() || []) translate();
    }
  }
  function set(next) {
    if (!["en", "ru"].includes(next) || next === lang) return;
    lang = next;
    try { localStorage.setItem(setting, lang); } catch {}
    if (localDesk) {
      try { document.cookie = setting + "=" + lang + "; SameSite=Strict; Path=/; Max-Age=31536000"; } catch {}
    }
    refresh();
    window.dispatchEvent(new Event("languagechange"));
  }

  window.ui = {get lang() { return lang; }, t, bind, set};
  for (const button of buttons) button.onclick = () => set(button.dataset.lang);
  refresh();
})();
