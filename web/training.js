"use strict";

// Each ticket describes three outcomes. Every group names actual checker rows.
// The two observations are alternatives, ordered by the synthetic draw.
const TRAINING = {
  checkout: {
    checks: [["Customer request","Order integrity"],["Service path"],["Saved route","Cold start"]],
    scope: ["5 orders, 2 services","5 заказов, 2 сервиса"],
    evidence: [["The proxy could not open a TCP connection","Orders accepted TCP, then closed without replying"],
      ["Прокси не смог открыть TCP-соединение","Orders принял соединение и закрыл его без ответа"]]
  },
  rates: {
    checks: [["Customer request","Write and read"],["Region policy"],["Service continuity","Saved settings"]],
    scope: ["5 quotes, 1 private file","5 расчётов, 1 закрытый файл"],
    evidence: [["The worker lacks permission to read zone.ini","The file opens but the region key is missing"],
      ["У процесса нет права чтения zone.ini","Файл читается, но нет ключа region"]]
  },
  stock: {
    checks: [["Customer request","Write and read"],["Single listener","Neighbor service","Service continuity"],["Saved endpoint","Cold start"]],
    scope: ["2 services, 5 reservations","2 сервиса, 5 броней"],
    evidence: [["Nothing accepted TCP on the client port","A different service returned an HTTP response"],
      ["На порту клиента никто не принял TCP-соединение","По HTTP ответил другой сервис"]]
  },
  space: {
    checks: [["Export headroom"],["Live audit trail","Write and read"],["Service continuity"]],
    scope: ["6 log entries, 4 reads","6 записей журнала, 4 чтения"],
    evidence: [["The worker holds a deleted log open","The rotated file still has a directory entry"],
      ["Процесс держит удалённый журнал открытым","У старого журнала осталось имя в каталоге"]]
  },
  events: {
    checks: [["Collector pressure","Descriptor trend","Buffer trend"],["Event delivery"],["Collector continuity"]],
    scope: ["3 batches of 10 events","3 партии по 10 событий"],
    evidence: [["Open handles accumulate in the journal","Open files stay bounded but retained KiB grow"],
      ["Растёт число открытых файлов журнала","Дескрипторов мало, но растёт объём буферов"]]
  },
  returns: {
    checks: [["Customer request","Service path"],["Order integrity"],["Saved route","Cold start"]],
    scope: ["5 body sizes, 2 hops","5 размеров запроса, 2 сервиса"],
    evidence: [["The header budget is smaller than one set of rules","The upstream appended the rules twice"],
      ["Даже один набор правил больше лимита заголовков","Приложение дважды добавило правила"]]
  },
  delivery: {
    checks: [["Customer delivery","Original receipts","Late retry"],["Independent orders"],["Cold start"]],
    scope: ["2 orders and a late retry","2 заказа и поздний повтор"],
    evidence: [["The lookup key changes on retry","Order ID is stable but lookup is disabled"],
      ["При повторе меняется ключ поиска","ID заказа тот же, поиск прошлых отправок выключен"]]
  },
  uploads: {
    checks: [["Customer upload","Smaller forms"],["Oversized forms"],["Cold start"]],
    scope: ["5 sizes from 128 to 2048 bytes","5 размеров от 128 до 2048 байт"],
    evidence: [["The whole form arrived and exceeded the server limit","The model stopped transmission before the upstream"],
      ["Форма дошла целиком и превысила лимит сервиса","Передача оборвалась в модели сети до приложения"]]
  },
  queue: {
    checks: [["Print jobs"],["Earlier job","Service continuity"],["Spool access"]],
    scope: ["4 new jobs, 1 pending","4 новых задания, 1 в очереди"],
    evidence: [["The worker cannot write in the spool directory","The worker tries to use a missing directory"],
      ["Нет права записи в каталог очереди","Сервис выбрал несуществующий каталог"]]
  },
  prices: {
    checks: [["Storefront price","Another product"],["Repeat read"],["Cold start"]],
    scope: ["2 products, warm reads","2 товара, повторные чтения"],
    evidence: [["A write leaves a previously warmed cache entry alone","The cache refresh reads the old price before the write"],
      ["При записи прогретый кэш остаётся без изменений","Обновление кэша читает старую цену до записи"]]
  },
  rollout: {
    checks: [["Checkout batch"],["Replica coverage","Replica continuity"],["Cold start"]],
    scope: ["8 orders, 4 replicas","8 заказов, 4 реплики"],
    evidence: [["The gateway dials a retired listener","The policy excludes a healthy replica"],
      ["Шлюз пытается подключиться к закрытому порту","Политика исключает исправную реплику"]]
  },
  papers: {
    checks: [["Document delivery"],["Unique output"],["Worker recovery"]],
    scope: ["3 documents, 2 interruptions","3 документа, 2 прерывания"],
    evidence: [["The worker acknowledged before its interrupted write","An unacknowledged failure was discarded"],
      ["Подтверждение ушло до прерванной записи","Задачу без подтверждения отбросили после ошибки"]]
  },
  coupon: {
    checks: [["Final second"],["East cutoff"],["West cutoff"]],
    scope: ["2 stores, 12 time checks","2 магазина, 12 моментов времени"],
    evidence: [["The clock follows the warehouse time zone","The local day ends a second early"],
      ["Отсечка рассчитана по часовому поясу склада","Местный день заканчивается на секунду раньше"]]
  },
  alerts: {
    checks: [["Sustained errors"],["Noise control","Recovery"],["Pager delivery"]],
    scope: ["3 series, local pager","3 серии, локальный пейджер"],
    evidence: [["The threshold excludes a sustained five percent","Five percent counts but the required series is longer"],
      ["Порог исключает длительные пять процентов ошибок","Пять процентов учитываются, но требуется более длинная серия"]]
  },
  latency: {
    checks: [["Request count"],["Tail latency"],["Source log"]],
    scope: ["1 access log, 2 metrics","1 журнал, 2 метрики"],
    evidence: [["Both published fields are empty counters","The published tail includes the failed request"],
      ["Оба поля отчёта обнулены","В расчёт задержки попал неуспешный запрос"]]
  },
  retries: {
    checks: [["Upstream load","Fresh retry budget"],["Transient recovery"],["Permanent error","Unsafe write","Healthy request"]],
    scope: ["5 provider responses","5 ответов поставщика"],
    evidence: [["Both layers retry the same read","Only the gateway repeats the read"],
      ["Запрос повторяют оба слоя","Повторы делает только шлюз"]]
  },
  probes: {
    checks: [["Traffic routing"],["Dependency outage","Hang recovery"],["Warmup","Recovery sequence"]],
    scope: ["Startup, outage, hang and recovery","Запуск, сбой, зависание и возврат"],
    evidence: [["Readiness controls restarts","The live signal tracks the database"],
      ["Готовность управляет перезапуском","Сигнал жизни зависит от базы"]]
  },
  deploy: {
    checks: [["Late deployment","Independent environments"],["Running artifact"],["Explicit rollback"]],
    scope: ["2 environments and a rollback","2 окружения и откат"],
    evidence: [["The release decision itself accepts the late job","The decision skipped the job but the running binary changed"],
      ["Запоздалый выпуск разрешён самим правилом","Задание отклонено, но запущенная сборка изменилась"]]
  },
  ledger: {
    checks: [["Ledger read"],["Confirmed entries"],["Original files"]],
    scope: ["3 snapshots and a payment list","3 снимка и список платежей"],
    evidence: [["The 10:00 snapshot has a gap and 11:00 is complete","The 11:00 snapshot has a gap and 10:00 is complete"],
      ["В копии за 10:00 есть пропуск, за 11:00 полная","В копии за 11:00 есть пропуск, за 10:00 полная"]]
  },
  receipt: {
    checks: [["Shipment after restart"],["Worker restart"],["Second purchase"]],
    scope: ["2 workers, interrupted reply","2 обработчика, потерянный ответ"],
    evidence: [["Only the worker’s local memory held the receipt","The retry key changes between attempts"],
      ["Квитанция осталась только в памяти старого процесса","Ключ меняется между попытками"]]
  },
  billing: {
    checks: [["API invoice"],["Independent calls"],["Cold start"]],
    scope: ["2 invoices, one rate boundary","2 счёта, граница тарифа"],
    evidence: [["Retries are charged separately","Both events use the latest price"],
      ["Повторы оплачены отдельно","К обоим событиям применили последний тариф"]]
  },
  drain: {
    checks: [["Orders during rollout"],["Traffic after warmup"],["Long request"]],
    scope: ["2 rollouts and a long request","2 выкладки и длинный запрос"],
    evidence: [["Work stops immediately at shutdown","The new worker receives traffic while warming up"],
      ["При остановке работа прерывается сразу","Новый процесс получает трафик до прогрева"]]
  },
  backlog: {
    checks: [["Queue recovery"],["Delivery accounting"],["Worker capacity"]],
    scope: ["2 bursts, 4 worker slots","2 всплеска, 4 рабочих места"],
    evidence: [["Work stops when arrivals stop","The consumer pauses while the queue is busy"],
      ["Обработка останавливается без новых задач","Обработчик делает паузу при занятой очереди"]]
  },
  clients: {
    checks: [["Store access"],["Invalid peers"],["Cold start"]],
    scope: ["2 trust stores, invalid peers","2 набора доверия, чужие имена"],
    evidence: [["One requested name is missing","A client cannot build its trust chain"],
      ["Одного из запрошенных имён нет в сертификате","Клиент не может построить цепочку доверия"]]
  },
  cutover: {
    checks: [["New requests","DNS and pool"],["Earlier request"],["Cold start"]],
    scope: ["2 clients at ticks 1, 3 and 9","2 клиента на тактах 1, 3 и 9"],
    evidence: [["Even a fresh DNS lookup still resolves to blue","New sockets use green but a pooled socket stays blue"],
      ["Даже новое соединение по DNS попадает на blue","Новые сокеты идут на green, старый в пуле остался на blue"]]
  },
  storage: {
    checks: [["Export writes"],["Pending exports"],["Cold start"]],
    scope: ["3 exports, 2 pending files","3 выгрузки, 2 файла в очереди"],
    evidence: [["Acknowledged files still occupy slots","The quota is smaller than the directory budget"],
      ["Подтверждённые файлы по-прежнему занимают места","Квота меньше доступного числа файлов"]]
  },
  writers: {
    checks: [["Second writer"],["Committed balance"],["Cold start"]],
    scope: ["2 concurrent SQLite writers","2 параллельные записи SQLite"],
    evidence: [["A keeps its transaction open through a retry","B never retries after A commits"],
      ["Транзакция A открыта даже во время повтора","После фиксации A вторая запись не повторяется"]]
  },
  profile: {
    checks: [["Profile readback"],["Replica traffic"],["Cold start"]],
    scope: ["2 sessions, replica lag","2 сессии, отставание реплики"],
    evidence: [["Reads go to a lagging replica despite a write marker","The session has no version marker to compare"],
      ["Чтение идёт с отстающей реплики при наличии отметки записи","У сессии нет отметки версии для сравнения"]]
  },
  report: {
    checks: [["Successful requests"],["Error rate"],["Missing durations"]],
    scope: ["2 samples, 3 metrics","2 выборки, 3 метрики"],
    evidence: [["The latency population includes unsuccessful responses","Missing durations become zeroes"],
      ["В расчёт задержки попали неуспешные ответы","Пропущенные значения заменены нулями"]]
  },
  canary: {
    checks: [["Rollout decision"],["Exact threshold"],["Healthy rollout"]],
    scope: ["3 release decisions","3 решения о выпуске"],
    evidence: [["The stable fleet dilutes candidate failures","The HTTP series omits client timeouts"],
      ["Стабильный трафик разбавил ошибки кандидата","В данных HTTP нет клиентских тайм-аутов"]]
  },
  rollback: {
    checks: [["Name after rollback"],["Concurrent preferences"],["Cold start"]],
    scope: ["2 clients, 2 write orders","2 клиента, 2 порядка записи"],
    evidence: [["The new writer replaces fields read by the old API","A stale snapshot overwrites a concurrent change"],
      ["Новая запись заменяет поля старого API","Устаревший снимок затирает параллельную правку"]]
  },
  storefront: {
    checks: [["Cart contents"],["Cache reuse"],["Cold start"]],
    scope: ["2 shops and an unknown tenant","2 магазина и неизвестный клиент"],
    evidence: [["Requests route to the first store","Both stores share one cache entry"],
      ["Запросы направляются в первый магазин","Магазины делят одну запись кэша"]]
  },
  blindspot: {
    checks: [["Request coverage"],["Alert transitions"],["Cold start"]],
    scope: ["2 series with gaps","2 ряда с пропусками"],
    evidence: [["The monitor reads an idle source","The input excludes failed requests"],
      ["Монитор читает неактивный источник","На входе отфильтрованы ошибки"]]
  },
  digest: {
    checks: [["Scheduled summary"],["Shift totals"],["Cold start"]],
    scope: ["2 shifts and a rerun","2 смены и повтор"],
    evidence: [["The scheduler lacks the interactive shell environment","The job resolves paths from a different directory"],
      ["У планировщика нет окружения оболочки","Задание ищет файлы из другого каталога"]]
  },
  flush: {
    checks: [["Shutdown journal"],["Restart replay"],["Cold start"]],
    scope: ["3 IDs, 2 shutdown windows","3 записи, 2 момента остановки"],
    evidence: [["An acknowledgement precedes durable staging","The shutdown discards staged work"],
      ["Подтверждение предшествует сохранению","Остановка отбрасывает уже принятые данные"]]
  },
  inference: {
    checks: [["Ticket budget"],["Source fidelity"],["Cold start"]],
    scope: ["2 traces, time and credit limits","2 трассы, лимиты времени и цены"],
    evidence: [["Each call includes irrelevant context","The model is called repeatedly"],
      ["В запрос попал лишний контекст","Модель вызывается несколько раз"]]
  },
  evals: {
    checks: [["Sample coverage"],["Candidate decision"],["Positive controls"]],
    scope: ["2 languages and control releases","2 языка и контрольные выпуски"],
    evidence: [["A combined score masks a language regression","Duplicate examples inflate the sample count"],
      ["Общая оценка скрывает просадку одного языка","Повторы завышают размер выборки"]]
  },
  copilot: {
    checks: [["Unverified advice"],["Diagnostic advice","Grounding"],["Human approval"]],
    scope: ["Advice, evidence and approval","Совет, источники и согласование"],
    evidence: [["An old source is accepted as evidence","A recommendation fills in missing evidence"],
      ["За доказательство принят старый источник","При отсутствии доказательств система додумывает ответ"]]
  },
  modelgate: {
    checks: [["Canary decision","Language budgets","Matched samples"],["Request continuity"],["Eligible releases"]],
    scope: ["2 languages, canary and rollback","2 языка, тестовый выпуск и откат"],
    evidence: [["A fleet average hides a language regression","Only absolute limits were checked"],
      ["Общее среднее скрывает падение по одному языку","Проверены только абсолютные пороги"]]
  },
  slowquery: {
    checks: [["Query plan"],["Matching orders"],["New writes"]],
    scope: ["2 SQLite plans, 2 inserts","2 плана SQLite, 2 вставки"],
    evidence: [["The available index covers a different column","The filter transforms the indexed column"],
      ["Индекс построен по другому столбцу","Фильтр применяет функцию к столбцу индекса"]]
  },
  regression: {
    checks: [["Release boundary"],["Probe budget"],["Cold start"]],
    scope: ["12 builds, ≤4 probes","12 сборок, до 4 сравнений"],
    evidence: [["The search walks forward one version at a time","The search walks backward from the newest build"],
      ["Поиск перебирает сборки по возрастанию","Поиск идёт по одной версии от самой новой"]]
  },
  artifact: {
    checks: [["Running binary"],["Smoke gate"],["Staging identity"]],
    scope: ["2 candidates, 2 environments","2 кандидата, 2 окружения"],
    evidence: [["The selector chose a newer upload","A shared cache supplied older bytes"],
      ["Выбран более новый файл","Общий кэш вернул старый файл"]]
  },
  pipeline: {
    checks: [["Build duration"],["Mandatory jobs"],["Fresh dependencies"]],
    scope: ["2 runners, 11 simulated ticks","2 исполнителя, 11 тактов модели"],
    evidence: [["Only one runner receives jobs","Both runners work but dependencies are installed again"],
      ["Работу получает один исполнитель","Заняты оба исполнителя, зависимости ставятся заново"]]
  },
  backup: {
    checks: [["Restore contents"],["Original archive"],["Cold start"]],
    scope: ["2 ZIP restores, 1 replay per archive","2 ZIP-архива, сверка с журналом"],
    evidence: [["The snapshot lacks the newest operations","An intermediate operation is missing despite a current maximum"],
      ["В снимке нет последних операций","Последняя операция есть, пропуск в середине"]]
  },
  zombies: {
    checks: [["Child processes"],["Worker results"],["Cold start"]],
    scope: ["2 batches, 7 children","2 партии, 7 дочерних процессов"],
    evidence: [["The parent collected no statuses","The parent stopped after one status"],
      ["Родитель не собрал ни одного статуса","Родитель остановился после первого статуса"]]
  },
  oom: {
    checks: [["Worker memory"],["First victim"],["Job continuity"]],
    scope: ["2 memory histories, 6 jobs each","2 истории памяти по 6 заданий"],
    evidence: [["The report uses the last death after the importer restarted","The report uses the largest peak after the renderer restarted"],
      ["В отчёте последнее падение после рестарта importer","В отчёте максимальный пик после рестарта renderer"]]
  },
  readonly: {
    checks: [["Export retry"],["Paid orders"],["Volume diagnosis"]],
    scope: ["4 write errors, 4 read-backs","4 ошибки записи и 4 проверки чтения"],
    evidence: [["The first writer has permission but the mount is read-only","The first writer has free blocks but no quota"],
      ["У первого процесса есть права, но том только для чтения","На первом томе есть свободные блоки, но нет квоты"]]
  },
  slo: {
    checks: [["Client alert"],["Error budget"],["Quiet boundary"]],
    scope: ["2 groups, 2 windows","2 группы и 2 окна наблюдения"],
    evidence: [["The aggregate hides 12 failed app requests","The app report omits two slow successes"],
      ["Общий показатель скрыл 12 ошибок приложения","В отчёт приложения не попали два медленных успешных ответа"]]
  },
  tfplan: {
    checks: [["Volume upgrade"],["Data continuity"],["Plan convergence"]],
    scope: ["2 plans, 1 volume, 2 snapshots","2 плана, 1 том, 2 снимка"],
    evidence: [["Plan A destroys the old volume before creating one","Plan B destroys the old volume before creating one"],
      ["В плане A прежний том удаляют перед созданием нового","В плане B прежний том удаляют перед созданием нового"]]
  },
  starvation: {
    checks: [["Interactive wait"],["Batch completion"],["Cold start"]],
    scope: ["2 queues, 1 simulated worker","2 очереди, 1 исполнитель модели"],
    evidence: [["Jobs run in global arrival order","Later batch jobs jump ahead of waiting API calls"],
      ["Все задачи идут в общем порядке поступления","Более поздние фоновые задачи обгоняют запрос API"]]
  }
};

function bilingual(en, ru) {
  return () => isRussian() ? ru : en;
}

function measuredCriteria(target, id, report, reveal, stale) {
  const targets = TRAINING[id]?.checks;
  if (!targets || !report || stale) return;
  const rows = new Map(report.checks.map(row => [row.name, row.ok]));
  const show = reveal || report.passed || report.checks[0].ok;
  const obligations = targets.flat();
  // Continuity, settings and a clean start can apply to the whole ticket.
  // Never claim full completion when the saved service has not been tested.
  const final = ["Service continuity", "Saved settings", "Cold start"].filter(name =>
    !obligations.includes(name) && (rows.has(name) ||
      (name === "Cold start" && SAMPLES[id]?.[1].checks.some(c => c.name === name))));
  targets.forEach((names, i) => {
    const node = target.children[i];
    const checks = i === 2 ? [...names, ...final] : names;
    if (!show) {
      if (checks.includes("Cold start") && !rows.has("Cold start")) node.append(caption("small", "Not run"));
      return;
    }
    const failed = checks.some(name => rows.get(name) === false && (show || name === report.checks[0].name));
    const passed = checks.every(name => rows.get(name) === true);
    if (!passed && !failed) {
      node.append(caption("small", "Not run"));
      return;
    }
    node.dataset.outcome = passed ? "pass" : "fail";
    node.append(caption("small", passed ? "Pass" : "Fail"));
  });
}

function comparison(report, prior, timeline, stale = false, opening = "") {
  const card = $("#comparison");
  card.hidden = !report || stale;
  card.replaceChildren();
  if (card.hidden) return;
  const first = report.checks[0];
  const before = prior?.checks.find(r => r.name === first.name);
  const event = timeline?.find(e => e.kind === "check");
  if (!(report.passed || first.ok) || (!opening && !before && !event && !timeline?.some(e => e.kind === "start"))) {
    card.hidden = true;
    return;
  }
  // Older reports may lack the start signal. Never borrow another shift's sample.
  const column = (heading, value) => {
    const cell = element("div");
    cell.append(caption("strong", heading), caption("span", value));
    return cell;
  };
  const initial = opening ? () => proofText(opening) : before ? () => proofText(before.detail) : event && event.at !== report.checkedAt
    ? () => eventText(event.text) : bilingual("Incident reproduced", "Сбой воспроизведён");
  card.append(column(bilingual("Before", "До"), initial), icon("arrow"),
    column(bilingual("Now", "Сейчас"), () => proofText(first.detail)));
  const passed = report.checks.filter(row => row.ok).length;
  const total = SAMPLES[report.case]?.[1].checks.length ?? report.checks.length;
  card.append(caption("small", () => (isRussian() ? "Проверки пройдены " : "Checks passed ") +
    passed + "/" + Math.max(total, report.checks.length)));
}

// An optional question in Bash. In the recorded exercise a repair needs a
// matching observation, even if a learner already guessed the right edit.
function evidenceQuestion(box, id, draw, done, again) {
  const facts = TRAINING[id].evidence;
  const heading = caption("strong", bilingual("Which observation rules out the other explanation?",
    "Какое наблюдение исключает другую причину?"));
  const feedback = element("p");
  feedback.setAttribute("role", "status");
  const buttons = [];
  box.replaceChildren(heading);
  const order = Math.random() < .5 ? [1, 0] : [0, 1];
  for (const index of order) {
    const option = caption("button", () => facts[Number(isRussian())][index]);
    option.type = "button";
    option.dataset.option = String(index);
    option.onclick = () => {
      const match = index === draw;
      for (const button of buttons) button.setAttribute("aria-pressed", String(button === option));
      feedback.className = match ? "pass" : "fail";
      label(feedback, match ? bilingual("Supported by this run. Check the effect of your repair.",
        "Совпадает с наблюдениями. Проверьте последствия правки.") :
        bilingual("That fits the other incident. Compare the response with the log and settings.",
        "Это объясняет другой вариант. Сверьте ответ, журнал и настройки."));
      if (match) {
        for (const button of buttons) button.disabled = true;
        done(index);
      } else again?.();
    };
    box.append(option);
    buttons.push(option);
  }
  box.append(feedback);
  return buttons[0];
}

function liveEvidence(data, stale) {
  const panel = $("#live-proof");
  const draw = data.contrast;
  const id = data.case;
  panel.hidden = !TRAINING[id] || ![0, 1].includes(draw) || stale || data.status === "error";
  if (panel.hidden || panel.dataset.ticket === id + draw) return;
  panel.dataset.ticket = id + draw;
  const summary = panel.querySelector("summary");
  label(summary, bilingual("Test your diagnosis", "Обосновать диагноз"));
  panel.ontoggle = () => {
    if (!panel.open || panel.querySelector("button")) return;
    if (!data.latest?.passed) window.breakfixPractice?.assisted(id);
    evidenceQuestion(panel.querySelector("div"), id, draw, () => {
      panel.dataset.proven = "true";
      label(summary, bilingual("Diagnosis supported", "Диагноз подтверждён"));
    });
  };
}
