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
  function setMode(value, persist = true) {
    guided = value;
    if (!persist) {
      window.dispatchEvent(new Event("practicechange"));
      return;
    }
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

  // One prediction, a way to see if the change took effect, and a
  // counterexample. None of these branches requires a particular repair.
  const prompts = {
    checkout: [
      ["Which hop should behave differently after your change? Predict its next log entry.",
        "На каком участке пути должно измениться поведение? Предскажите следующую запись в журнале."],
      ["Find the service in procs. Compare its latest startup or reload in logs with the setting on disk. Send one new request.",
        "Найдите сервис в procs. Сверьте его последний запуск или перечитывание настроек в logs с файлом на диске. Повторите запрос."],
      ["Compare a new order with a health check. How far did each travel? Which hop would behave differently after a fresh start?",
        "Сравните создание заказа с запросом /health. До какого сервиса дошёл каждый запрос? Что изменится при новом запуске?"]
    ],
    rates: [
      ["What must the worker be able to do for one quote? What should another user still be unable to do?",
        "Какое действие нужно процессу для расчёта цены? Какое действие должно остаться недоступным другим пользователям?"],
      ["Compare the worker UID with the owner in ls -ln. Send a new quote request and read the newest error. Did the operation change?",
        "Сверьте UID процесса с владельцем из ls -ln. Снова запросите цену и прочитайте последнюю ошибку. На каком действии она возникла?"],
      ["Can the original worker still serve the same region privately? Check both the owner and the other two permission groups.",
        "Обслуживает ли исходный процесс тот же регион с прежними ограничениями доступа? Сверьте права владельца, группы и остальных."]
    ],
    stock: [
      ["Which row in sockets would convince you the warehouse can reach its service?",
        "Какая строка в sockets убедит вас, что склад может подключиться к сервису?"],
      ["Look up the worker in procs. Compare its newest startup or reload in logs with the port in sockets.",
        "Найдите процесс в procs. Сравните последнюю запись о запуске или перечитывании настроек в logs с портом в sockets."],
      ["Count every listener, then compare the saved address with the one that worked. What will the next startup use?",
        "Сосчитайте все слушающие сокеты и сравните сохранённый адрес с работающим. Какой адрес получит сервис при новом запуске?"]
    ],
    space: [
      ["What should change in df and files while the same process keeps logging?",
        "Что должно измениться в df и files, если тот же процесс продолжит писать журнал?"],
      ["Match the PID in files to procs again. Which target still accounts for the gap? Did the worker acknowledge anything in logs?",
        "Снова сопоставьте PID из files и procs. Какой объект всё ещё объясняет разницу в объёме? Есть ли подтверждение от процесса в logs?"],
      ["Compare the last audit entry before and after a test. Did the same writer reach the visible file as well as free enough space?",
        "Сравните конец журнала до и после проверки. Хватает ли места и видна ли новая запись от того же процесса по прежнему пути?"]
    ],
    events: [
      ["What should happen to the file count and the last event ID over two batches?",
        "Как должны измениться число открытых файлов и последний ID события за два пакета?"],
      ["Check the worker’s latest message in logs. Compare files for the same PID across two requests.",
        "Изучите последнее сообщение процесса в logs. Сравните вывод files для одного PID после двух запросов."],
      ["Watch the latest IDs as well as open_fds. Could the count look good because delivery stopped?",
        "Проверьте вместе последние ID и open_fds. Могло ли число уменьшиться из-за того, что доставка остановилась?"]
    ],
    returns: [
      ["What should the caller and the application each see for a new return? How could you check before retrying?",
        "Что должны увидеть оператор и приложение при новом возврате? Как это выяснить до повторной отправки?"],
      ["Read the latest reload message, then follow a single request through both logs. Which reply did the caller actually receive?",
        "Найдите последнюю запись о перечитывании настроек и проследите один запрос по обоим журналам. Какой ответ получил оператор?"],
      ["Compare replies for different sizes and read the saved ID before retrying. Does a successful write guarantee a readable receipt?",
        "Сравните ответы для разных размеров и проверьте сохранённый ID до новой попытки. Гарантирует ли успешная запись получение квитанции?"]
    ],
    delivery: [
      ["Predict the number of warehouse instructions for one retry and for two separate purchases.",
        "Предскажите число заданий складу для повтора одного заказа и для двух разных покупок."],
      ["Find the latest settings message in logs. Count only new instructions for a fresh test order. Earlier lines remain in the file.",
        "Найдите последнее сообщение о настройках в logs. Считайте только новые задания для нового заказа. Старые строки остаются в файле."],
      ["Compare one retry with a second purchase of the same item. Count receipts and instructions separately.",
        "Сравните повторную отправку с новой покупкой того же товара. Сосчитайте квитанции и задания складу по отдельности."]
    ],
    uploads: [
      ["Which two form sizes would prove that the carrier honours its published limit?",
        "Какие два размера формы покажут, что перевозчик соблюдает заявленное ограничение?"],
      ["Look for the latest settings message in logs. Send one new form and compare the server’s byte count with wc -c.",
        "Проверьте последнее сообщение о настройках в logs. Отправьте форму ещё раз и сверьте число байтов у сервиса с wc -c."],
      ["Try the largest allowed form and one extra byte. Which of those records should you be able to read back?",
        "Сравните предельную форму с формой на байт больше. Какую из них удастся прочитать после отправки?"]
    ],
    queue: [
      ["Which operation creates a job? Which existing item must stay intact?",
        "Какое действие создаёт задание? Какое существующее задание должно остаться без изменений?"],
      ["Use ls -ld to compare the directory with its contents. Which permission group applies to the worker in procs?",
        "С помощью ls -ld сравните каталог с его содержимым. Какая тройка прав действует для процесса из procs?"],
      ["Compare an earlier job with a new one. Check who can read each file and who can list the directory.",
        "Сравните прежнее и новое задания. Кто может читать каждый файл? Кто может получить список файлов в каталоге?"]
    ],
    prices: [
      ["Predict the amount and source on the first read after a write, then on a second read.",
        "Какую цену и какой источник вы ожидаете при первом чтении после записи? А при повторном?"],
      ["Read a price once, write a different amount, then look up that same product. Compare the sequence with the newest entries in logs.",
        "Прочитайте цену, запишите другую сумму и запросите тот же товар. Сверьте порядок событий с последними строками в logs."],
      ["Can a read show the new price while repeated reads still reuse an unchanged value? Compare the amount with cache_hits.",
        "Проверьте и новую цену, и повторное чтение без изменений. Как меняется cache_hits в каждом случае?"]
    ],
    rollout: [
      ["How many requests would you need to see every worker? Predict where a failure might recur.",
        "Сколько запросов нужно, чтобы увидеть все процессы? На каком запросе ошибка может повториться?"],
      ["Compare destinations from one fresh round in logs with the live rows in sockets. Are you looking at the current workers?",
        "Сверьте адреса из свежей серии запросов в logs с текущими строками в sockets. Видите ли вы действующие процессы?"],
      ["Follow an entire rotation. Did each expected worker handle an order, including the last one?",
        "Проследите полный круг запросов. Принял ли заказ каждый ожидаемый процесс, включая последний?"]
    ],
    papers: [
      ["Which IDs should reach the recipient if processing stops and starts again?",
        "Какие ID должны дойти до получателя, если обработку прервать и снова запустить?"],
      ["Follow a fresh ID from acceptance to output in logs. Where does its trace end after an interruption?",
        "Проследите в logs путь нового ID от приёма до выдачи. Где прерывается след после остановки обработки?"],
      ["Compare the accepted and delivered IDs individually. Could a duplicate be hiding a missing document in the totals?",
        "Сверьте принятые и доставленные ID по одному. Мог ли дубль скрыть пропуск в общем числе документов?"]
    ],
    alerts: [
      ["Mark the first bad minute and the first minute you would page. Are they the same?",
        "Отметьте первую плохую минуту и момент вызова дежурного. Они совпадают?"],
      ["Compare the running rule in http 8080/alerts to the file, then send the same series again.",
        "Сверьте ответ http 8080/alerts с файлом и отправьте тот же ряд повторно."],
      ["Put one good minute between two short spikes. Which flag, if any, turns true?",
        "Разделите два коротких всплеска одной хорошей минутой. Загорится ли хоть один флаг?"]
    ],
    latency: [
      ["Name a line to keep and one to skip. Can you justify each decision using the column names?",
        "Выберите две строки, одну оставьте, другую исключите. Обоснуйте решение по заголовкам."],
      ["Compare the two values in http 8080/latency with the ones saved on disk. Check the original log is intact.",
        "Сопоставьте значения http 8080/latency с сохранёнными. Проверьте целостность исходного журнала."],
      ["Recount only orders with a duration. Number the sorted times from one. What is immediately above your chosen position?",
        "Пересчитайте заказы с известным временем. Пронумеруйте отсортированные значения с единицы. Что идёт сразу после выбранной позиции?"]
    ],
    retries: [
      ["Draw the calls made for a single request. Which call would you still need if the first 503 were temporary?",
        "Нарисуйте вызовы на один запрос. Какой вызов ещё понадобится при разовом 503?"],
      ["Send a new ID and find only that ID in attempts.ndjson. Are you counting records from an earlier request?",
        "Отправьте новый ID и найдите в attempts.ndjson только его. Не попали ли в подсчёт записи старого запроса?"],
      ["Compare transient, permanent and unsafe. Which response hides a committed write?",
        "Сопоставьте transient, permanent и unsafe. Какой ответ скрывает уже совершённую запись?"]
    ],
    probes: [
      ["If the database returns in one second, would replacing the worker help? What if the worker has stopped responding?",
        "Если база вернётся через секунду, поможет ли замена процесса? А если завис сам процесс?"],
      ["Repeat a state with a new ID. Compare the decision in logs with the reply, including traffic.",
        "Повторите событие с новым ID. Сверьте решение в logs и в ответе, включая traffic."],
      ["Check start, healthy and hang separately. Where would a constant restart or routing decision fail?",
        "Отдельно проверьте start, healthy и hang. Где подведёт неизменное решение о перезапуске или трафике?"]
    ],
    deploy: [
      ["Mark the two start numbers before reading the outcomes. Which job represents the more recent decision?",
        "Отметьте оба значения start до просмотра результата. Какое задание отражает более позднее решение?"],
      ["Compare http 8080/deploy with the file and follow the same jobs again in logs.",
        "Сверьте http 8080/deploy с файлом и ещё раз проследите те же задания в logs."],
      ["Try a deliberate rollback and an unrelated staging deployment. When should the production version change?",
        "Попробуйте явный откат и независимую выкладку в staging. Когда должна меняться рабочая версия?"]
    ],
    ledger: [
      ["Which source gives the expected amounts independently of the snapshots?",
        "Какой источник даёт ожидаемые суммы независимо от снимков?"],
      ["Read the file name in http 8080/ledger. Can you query that file and see the same last row?",
        "Посмотрите имя файла в http 8080/ledger. Удаётся ли прочитать из него ту же последнюю строку?"],
      ["Check every sequence number and amount. Are the original snapshots still independent files?",
        "Сверьте каждый номер и сумму. Остались ли исходные снимки отдельными файлами?"]
    ],
    coupon: [
      ["Which local day does each UTC timestamp fall on? Predict the result one second before and at the boundary.",
        "На какой местный день приходится каждый момент UTC? Предскажите результат за секунду до границы и на самой границе."],
      ["Read the latest settings message in logs. Keep the UTC instant fixed and compare the local dates for both zones.",
        "Проверьте последнее сообщение о настройках в logs. Для одного момента UTC сравните местные даты в обоих поясах."],
      ["Try just before, exactly at and just after midnight in both zones. At which instant should the answer change?",
        "Сравните ответы перед полуночью, ровно в полночь и сразу после неё в обоих поясах. В какой момент должен измениться ответ?"]
    ]
  };

  // Examples refer to fictional objects. Only the diagnostic command in
  // the action bar can be inserted into Bash.
  function example(id) {
    if (id === "rates" || id === "queue") return [
      "chmod u+x demo.sh",
      local("Here u selects the owner and +x grants execution. The letters r and w mean read and write. On a directory x allows traversal. Which single permission does your worker need?",
        "Здесь u означает владельца, +x разрешает запуск. Буквы r и w отвечают за чтение и запись. Для папки x разрешает проход. Какое право нужно процессу?")
    ];
    if (id === "latency") return [
      "awk '$1 == \"west\" {print $2}' demo.tsv | sort -n",
      local("This prints field two only for rows starting with west, then sorts numbers in ascending order. How would you recognise a row in your own log?",
        "Пример берёт второе поле строк, начинающихся с west, и сортирует числа по возрастанию. Как распознать нужную строку в вашем журнале?")
    ];
    if (id === "ledger") return [
      "cp demo.db working.db",
      local("This makes a separate copy. An existing destination would be overwritten. Check the names with ls and compare the rows before switching.",
        "Команда создаёт отдельную копию. Существующий файл назначения будет перезаписан. Сверьте имена через ls и сравните строки до переключения.")
    ];
    if (id === "space") return [
      "reload demo",
      local("This sends SIGHUP to a service named demo. A worker can use that signal to reopen files. Check its name in procs and compare files before and after.",
        "Так сервису demo передают сигнал SIGHUP. Процесс может использовать его для повторного открытия файлов. Уточните имя процесса в procs и сравните вывод files до и после.")
    ];
    return [
      "edit demo.conf",
      local("At edit> enter a to add a line or its number to replace one. Type the text, then p to review. Enter w to save or q to discard. A service called demo can reread its settings with reload demo.",
        "В ответ на edit> введите a для новой строки или номер для замены. Введите текст, затем p для просмотра. Команда w сохранит файл, q отменит правки. Сервис demo перечитает настройки по команде reload demo.")
    ];
  }

  const topicNames = {
    tool: ["I need a command", "Не знаю команду"],
    change: ["Nothing changed", "Ничего не изменилось"],
    check: ["Checks still fail", "Проверка не прошла"]
  };

  function coach(data, selected) {
    const lastLesson = window.LESSONS[data.case].at(-1);
    const [predict, retest, compare] = Object.hasOwn(prompts,data.case) ? prompts[data.case] : [
      [lastLesson.en[1], lastLesson.ru[1]],
      ["Check logs for the last accepted settings. Repeat the same experiment and compare the effect.",
        "Найдите в logs последнее подтверждение применения настроек. Повторите опыт и сравните результат."],
      [lastLesson.en[2], lastLesson.ru[2]]
    ];
    const change = data.timeline.findLast(e => e.kind === "edit" || e.kind === "reload");
    const saved = change?.kind === "edit";
    const rejected = change?.kind === "reload" && change.text.endsWith(" · rejected");
    const failed = data.latest?.passed === false;
    const topic = selected || (saved || rejected ? "change" : failed ? "check" : "tool");
    let watch = local(...predict);
    if (!change && !failed) watch += local(" Change one thing, then run check.",
      " Измените что-то одно, затем запустите check.");
    if (data.status === "checking") watch = local("Checks are running. Which result do you expect to change?",
      "Идёт проверка. Какой результат должен измениться?");
    else if (data.status === "error") watch = local("The last measurement is unavailable. Try check again before drawing a conclusion.",
      "Результат недоступен. Повторите check, прежде чем делать вывод.");
    else if (saved) watch = local("A file was saved. Which process should read it? Look for a fresh confirmation in logs.",
      "Файл сохранён. Какой процесс должен его прочитать? Поищите подтверждение в свежих записях logs.");
    else if (rejected) watch = local("The worker rejected a reload. Read the latest error in logs before testing again.",
      "Процесс отклонил новые настройки. Прочитайте последнюю ошибку в logs перед следующей попыткой.");

    const clue = topic === "change" ? local(...retest) : local(...compare);
    const prefix = failed ? local("The latest check is still open. ", "Последняя проверка не прошла. ") : "";
    return {watch, topic, clue: prefix + clue};
  }

  function debrief(data) {
    const ticket = INCIDENTS[data.case];
    return {
      command: "review",
      en: ["Explain the recovery", "The service checks passed. What did you observe that ruled out the closest alternative?", ticket.review],
      ru: ["Объясните результат", "Сервис прошёл проверки. Какое наблюдение помогло вам исключить другую возможную причину?", window.RU_CASES[data.case].review]
    };
  }

  function route(command) {
    const request = command.match(/^http (?:(GET|POST) )?(\d+)\/([a-z]+)/);
    return request ? (request[1] || "GET") + " :" + request[2] + "/" + request[3] + " · " : "";
  }

  function observation(data, command, entered) {
    const path = route(command);
    // The redacted timeline never identifies a body or an ID. For steps
    // sharing a route, keep all response codes in Bash and the timeline.
    if (!path) return "";
    const probe = data.timeline.findLast(e => e.kind === "probe" && e.text.startsWith(path));
    if (!probe || entered.some(e => e.at === probe.at && e.text === probe.text)) return "";
    if (window.LESSONS[data.case].filter(s => route(s.command) === path).length !== 1) {
      return local("Compare the replies in Bash", "Сравните ответы в Bash");
    }
    return local("Last ", "Последний ") + probe.text;
  }

  // Use only visible probe summaries. A route shared across steps never
  // identifies a payload, so it cannot prove that the requested test ran.
  function adapt(data, command, entered, clue) {
    const probes = data.timeline.filter(e => e.kind === "probe" && !entered.some(earlier =>
      earlier.at === e.at && earlier.text === e.text));
    const last = probes.at(-1);
    if (!last) return clue;
    const goal = route(command);
    const actual = last.text.split(" · ")[0];
    const status = last.text.match(/ · HTTP (\d{3})$/)?.[1];
    let question;
    if (!status) {
      question = local("No HTTP code came back. Check which process was listening at the destination before interpreting the response.",
        "В ответе нет кода HTTP. Прежде чем разбирать содержимое ответа, проверьте, какой процесс слушал этот адрес.");
    } else if (goal && !last.text.startsWith(goal)) {
      question = local("Your latest request used " + actual + ". Compare its method and destination with the operation under investigation.",
        "Последний запрос — " + actual + ". Сопоставьте метод и адрес с операцией, которую проверяете.");
    } else if (goal && window.LESSONS[data.case].filter(s => route(s.command) === goal).length > 1) {
      question = local("The same route is used in more than one test. Compare the two bodies in Bash before attributing the result.",
        "Несколько проверок используют один путь. Сравните содержимое запросов и ответов в Bash, прежде чем делать вывод.");
    } else if (probes.length > 1 && probes.at(-2).text === last.text) {
      question = local("The last two requests show the same status. Vary one input or compare the corresponding log entries.",
        "Последние два запроса вернули одинаковый код. Измените один параметр или сопоставьте записи в журнале.");
    } else if (status.startsWith("2") && actual.endsWith("/health")) {
      question = local("The health request succeeded. Compare the service name in the response with the operation the customer needs.",
        "Запрос к /health успешен. Сопоставьте имя ответившего сервиса с операцией, нужной пользователю.");
    } else if (status.startsWith("2")) {
      question = local("HTTP " + status + " confirms an answer. Which independent observation would verify the outcome?",
        "HTTP " + status + " подтверждает получение ответа. Какое независимое наблюдение подтвердит результат операции?");
    } else {
      question = local("A service returned HTTP " + status + ". Check which component handled the request first.",
        "Один из сервисов вернул HTTP " + status + ". Проверьте, какой компонент первым обработал запрос.");
    }
    return question + " " + clue;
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
    const reveal = element("button");
    reveal.id = "show-command";
    $("#step-command").before(reveal);
    let shown = false;
    reveal.onclick = () => {
      shown = true;
      render();
      $("#step-command").focus();
    };
    const next = $("#step-next");
    const back = $("#step-back");
    const fold = $("#step-fold");
    const explain = $("#step-explain");
    const topics = [...box.querySelectorAll("[data-topic]")];
    let last, index = 0, expanded = false, compact = false;
    let command = "", selected = "", entered = [];

    function navigate(value) {
      shown = false;
      index = value;
      expanded = compact = false;
      selected = "";
      entered = last.timeline;
      window.breakfixPractice?.saveStep(last.case, index);
      render();
    }

    function support(coaching, text) {
      $("#step-support").hidden = !expanded;
      $("#step-pin span").textContent = local("Keep open in Bash", "Не сворачивать при вводе");
      $("#step-topics").hidden = !coaching;
      $("#step-topics").setAttribute("aria-label", local("Where are you stuck?", "Что вызвало трудности?"));
      for (const button of topics) {
        const name = button.dataset.topic;
        button.textContent = local(...topicNames[name]);
        button.setAttribute("aria-pressed", String(coaching?.topic === name));
      }
      const clue = $("#step-clue");
      if (!expanded) {
        if (clue.hasChildNodes()) clue.replaceChildren();
      } else if (coaching?.topic === "tool") {
        const [sample, explanation] = example(last.case);
        const prefix = local("Example only · ", "Пример · ");
        if (clue.textContent !== prefix + sample + ". " + explanation) {
          clue.replaceChildren(prefix, element("code", sample), ". ", explanation);
        }
      } else {
        const message = coaching?.clue || text;
        if (clue.textContent !== message) clue.textContent = message;
      }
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
      const step = recovered ? debrief(last) : steps[index];
      const coaching = !step && coach(last, selected);
      const [title, watch, clue] = step ? step[window.ui.lang] :
        [local("Test your explanation", "Проверьте свою версию"), coaching.watch, ""];
      if (!recovered && !document.body.classList.contains("browsing")) window.breakfixPractice?.assisted(last.case);
      command = step?.command || "check";
      const progress = (index + 1) + local(" of ", " из ") + count;
      $("#step-position").textContent = recovered ? local("Restored", "Восстановлено") : local("Step ", "Шаг ") + progress;
      if (fold.querySelector("span").textContent !== title) fold.querySelector("span").textContent = title;
      fold.title = compact ? local("Show step", "Развернуть шаг") : local("Collapse step", "Свернуть шаг");
      fold.setAttribute("aria-expanded", String(!compact));
      $("#step-details").hidden = compact;
      $("#step-watch").textContent = watch;
      const ask = history.state?.questions && !shown && !coaching && !recovered;
      reveal.hidden = !ask;
      reveal.textContent = local("Show command", "Показать команду");
      $("#step-command").hidden = !!ask;
      $("#step-command code").textContent = ask ? "" : command;
      $("#step-command span").textContent = local("Insert", "Вставить");
      $("#step-command").title = local("Insert at the cursor. Press Enter to run.", "Вставить в строку. Нажмите Enter для запуска.");
      const response = observation(last, command, entered) || local("Press Enter to run", "Для запуска нажмите Enter");
      if ($("#step-response").textContent !== response) $("#step-response").textContent = response;
      $(".step-controls").hidden = !!recovered;
      back.setAttribute("aria-label", local("Previous step", "Предыдущий шаг"));
      back.disabled = index === 0;
      next.querySelector("span").textContent = index === count - 1
        ? local("First step", "К началу") : local("Next step", "Дальше");
      next.querySelector("use").setAttribute("href", index === count - 1 ? "#again" : "#arrow");
      explain.querySelector("span").textContent = expanded ? local("Show less", "Свернуть")
        : coaching ? local("I’m stuck", "Нужна помощь")
        : recovered ? local("Reflect", "Разбор") : local("Look closer", "На что смотреть");
      explain.setAttribute("aria-expanded", String(expanded));
      support(coaching, expanded && !coaching && !recovered ? adapt(last, command, entered, clue) : clue);
    }

    toggle.onclick = () => setMode(!guided);
    back.onclick = () => { if (index) navigate(index - 1); };
    next.onclick = () => navigate((index + 1) % (window.LESSONS[last.case].length + 1));
    explain.onclick = () => { expanded = !expanded; selected = ""; render(); };
    fold.onclick = () => { compact = !compact; render(); };
    // Only react to focus. Never read or intercept the learner’s keystrokes.
    $("#terminal").addEventListener("focusin", () => {
      if (!box.hidden && expanded && !$("#step-pin input").checked) {
        expanded = false;
        selected = "";
        render();
      }
    });
    for (const button of topics) {
      button.onclick = () => { selected = button.dataset.topic; render(); };
    }
    $("#step-command").onclick = () => {
      entered = last.timeline;
      render();
      terminal.insert(command);
    };
    window.addEventListener("practicechange", () => { if (last) entered = last.timeline; });
    window.addEventListener("resumedesk", render);
    window.bgcModes?.mount();
    listen(render);
    return {
      update(data) {
        if (!Object.hasOwn(window.LESSONS, data.case)) return;
        if (!last) {
          entered = data.timeline;
          const saved = window.breakfixPractice?.step(data.case);
          if (Number.isInteger(saved) && saved >= 0 && saved <= window.LESSONS[data.case].length) index = saved;
        }
        if (last?.status !== data.status && (data.status === "restored" || last?.status === "restored")) {
          expanded = compact = false;
          selected = "";
          entered = data.timeline;
        }
        last = data;
        render();
      }
    };
  }

  return {choose, mount, guided: () => guided ?? initialMode(), setMode};
})();
