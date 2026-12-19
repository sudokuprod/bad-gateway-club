"use strict";

const $ = selector => document.querySelector(selector);
const narrow = matchMedia("(max-width: 51rem)");
const picker = $("#file");
const menu = $("#menu");
const services = {
  ...(typeof MATERIALS === "undefined" ? {} : Object.fromEntries(Object.keys(MATERIALS.OPENER).map(id => [id, INCIDENTS[id].title]))),
  checkout: "Checkout", rates: "Shipping quotes", stock: "Stock reservations", space: "Export storage",
  events: "Event collection", delivery: "Order delivery", uploads: "Uploads", queue: "Print queue",
  prices: "Store prices", returns: "Returns", rollout: "Service rollout",
  papers: "Document processing", coupon: "Coupon validation",
  alerts: "Error alerts", latency: "Latency report", retries: "Quote provider",
  probes: "Worker health", deploy: "Deployment jobs", ledger: "Payment ledger"
};
const activityKinds = {
  start: ["Shift started", "play"], probe: ["Probe", "shell"], hint: ["Hint", "bulb"],
  note: ["Field note", "log"], edit: ["File saved", "edit"], reload: ["Reload", "again"],
  check: ["Check", "events"], restored: ["Restored", "pass"], review: ["Debrief", "log"],
  error: ["Check unavailable", "fail"]
};
const now = { id: "checkout", phase: 0, report: null, reading: false, demo: true };

const translate = english => window.ui?.t(english) ?? english;
const isRussian = () => window.ui?.lang === "ru";
const label = window.ui?.bind ?? ((node, source, attr) => {
  if (typeof node === "string") node = $(node);
  const text = typeof source === "function" ? source() : source;
  if (attr) node.setAttribute(attr, text);
  else node.textContent = text;
  return node;
});
const caption = (tag, text) => label(element(tag), text);
const proofText = text => isRussian() ? window.ruEvidence?.(text) ?? text : text;
const eventText = text => isRussian() ? window.ruEvent?.(text) ?? text : text;

function element(tag, value) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  return node;
}

function icon(name) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const use = document.createElementNS(ns, "use");
  svg.setAttribute("aria-hidden", "true");
  use.setAttribute("href", "#" + name);
  svg.append(use);
  return svg;
}

function selectField(control) {
  // Keep the native menu, keyboard behaviour and form label. The decorative
  // chevron shares the desk's icon geometry without covering the hit target.
  const field = element("span");
  field.className = "select-field";
  field.append(control, icon("down"));
  return field;
}

// Preview obligations are descriptive. Only a measured report can mark a check as passed.
const criteria = {
  slowquery: [
    ["SQLite uses indexed search", "Both exact matches returned", "New inserts visible after restart"],
    ["Поиск SQLite по индексу", "Оба точных совпадения на месте", "Новые строки видны и после перезапуска"]
  ],
  regression: [
    ["Prove adjacent good and bad builds", "Spend at most four comparisons", "Reproduce the boundary after restart"],
    ["Подтверждены соседние сборки до и после сбоя", "Не больше четырёх сравнений", "Повтор после перезапуска"]
  ],
  artifact: [
    ["Production matches the tested bytes", "A failing smoke test stops promotion", "Staging stays unchanged"],
    ["В проде проверенный файл", "Провал smoke-теста останавливает выпуск", "Стенд не изменился"]
  ],
  pipeline: [
    ["At most 11 ticks on two runners", "All three gates can block a release", "New dependencies installed after a lock change"],
    ["До 11 тактов на двух исполнителях", "Сохранены три обязательные проверки", "Изменившиеся зависимости обновлены"]
  ],
  backup: [
    ["No gaps, losses or duplicate payments", "Keep the source ZIP, restore separately", "Repeat from a clean start"],
    ["Все платежи на месте без дублей", "Архив цел, результат в отдельной папке", "Восстановление повторяется с нуля"]
  ],
  zombies: [
    ["No child left waiting for collection", "Keep all exit codes including errors", "Repeat with a new parent"],
    ["Родитель собрал всех потомков", "Сохранены коды выхода и ошибки", "Повтор с новым родителем"]
  ],
  oom: [
    ["No restart at 128 MiB","Identify the first victim twice","All six jobs survive the replay"],
    ["Нет рестартов при 128 МиБ","Первая жертва найдена в обоих опытах","Все шесть заданий завершены"]
  ],
  readonly: [
    ["Four writable targets","Paid orders kept private","Repair each failed layer"],
    ["Запись на все четыре тома","Оплаты сохранены и защищены","Устранена причина каждого отказа"]
  ],
  slo: [
    ["Page for app checkout","99% within 400 ms per client","No alert at exactly the budget"],
    ["Тревога для приложения","99% за 400 мс по каждому клиенту","На границе бюджета тихо"]
  ],
  tfplan: [
    ["Upgrade to tier two","Keep the volume and every order","Empty second plan"],
    ["Том второго класса","Сохранены том и все заказы","Повторный план пуст"]
  ],
  starvation: [
    ["Each interactive wait ≤1 tick", "No dropped jobs or queue reordering", "Same guarantees after restart"],
    ["Запрос API ждёт не больше такта", "Очереди обработаны по порядку без потерь", "Гарантии сохраняются после перезапуска"]
  ],
  checkout: [
    ["Create and read back 5/5 orders on :8080","Both services stay up","A new order passes after restart"],
    ["Создать и прочитать 5 из 5 заказов через :8080","Оба сервиса работают","Новый заказ проходит после перезапуска"]
  ],
  rates: [
    ["North quotes work on :8080","Only the owner can read the region file","Keep the same process and settings"],
    ["Расчёт для севера работает на :8080","Файл региона читает только владелец","Процесс и настройки сохранены"]
  ],
  stock: [
    ["Read all 5 reservations on :8080","Original neighbor on :8082, no spare listener","Both endpoints survive restart"],
    ["Все 5 броней читаются через :8080","Сосед на :8082, лишних сокетов нет","Оба адреса работают после перезапуска"]
  ],
  space: [
    ["At least 110 MiB free in /work","New exports appear in audit.log","The original process stays up"],
    ["В /work свободно от 110 МиБ","Новые выгрузки видны в audit.log","Исходный процесс работает"]
  ],
  events: [
    ["Under 20 open files and ≤240 KiB retained","Every new event reaches journal.ndjson","Keep the original collector"],
    ["До 19 открытых файлов и до 240 КиБ буферов","Каждое событие попало в journal.ndjson","Коллектор тот же"]
  ],
  returns: [
    ["Write and read 5/5 returns on :8080","JSON up to 4096 bytes works","Keep orders.local across restart"],
    ["Записать и прочитать 5 возвратов через :8080","JSON до 4096 байт проходит","После запуска сохраняется orders.local"]
  ],
  delivery: [
    ["One shipment per order, even after retries","Two orders for one item both ship","Repeat with fresh processes"],
    ["Одна отправка на заказ с учётом повторов","Два заказа одного товара отправлены","Повтор на свежих процессах"]
  ],
  uploads: [
    ["Read back JSON through 1024 bytes","Larger bodies get 413 and leave no record","Repeat after restart"],
    ["JSON до 1024 байт включительно читается","Сверх лимита ответ 413 без записи","Повтор после перезапуска"]
  ],
  queue: [
    ["New jobs enter the queue via :8080","Keep pending.json and the original process","Only the owner can access the spool"],
    ["Новые задания попадают в очередь на :8080","Сохранены pending.json и процесс","Доступ к очереди только у владельца"]
  ],
  prices: [
    ["The first read sees the new price","Repeated reads still hit cache","Repeat after restart"],
    ["Новая цена видна сразу","Повторные чтения идут из кеша","Повтор после перезапуска"]
  ],
  rollout: [
    ["Write and read 8/8 orders on :8080","Two orders per original replica","Repeat after restart"],
    ["Записать и прочитать 8 заказов через :8080","По два на каждую исходную реплику","Повтор после перезапуска"]
  ],
  papers: [
    ["Each invoice delivered once","Page counts match","Survive stops before and after the write"],
    ["Каждый счёт доставлен один раз","Число страниц совпадает","Пережить остановку до и после записи"]
  ],
  coupon: [
    ["Discount works through 23:59:59","No discount from local midnight","Check UTC+02 and UTC−05"],
    ["Скидка работает до 23:59:59 включительно","С местной полуночи скидки нет","Проверить UTC+02 и UTC−05"]
  ],
  alerts: [
    ["Page on minute 3 at ≥5% errors","Ignore spikes, clear below 5%","One acknowledged page and clear per incident"],
    ["Тревога на 3-й минуте при ≥5% ошибок","Без всплесков, сброс ниже 5%","Один вызов и один отбой с подтверждением"]
  ],
  latency: [
    ["Count timed /orders 2xx responses","p95 uses rank ⌈0.95 × count⌉ by total_ms","Save in latency.conf, preserve log and seed"],
    ["Учтены /orders 2xx с замером","p95 по total_ms на позиции ⌈0,95 × count⌉","Итог в latency.conf, журнал и seed целы"]
  ],
  retries: [
    ["At most two attempts under load","Recover after a temporary 503","One call for success, 422 or uncertain write"],
    ["До двух попыток при перегрузке","Восстановление после временной 503","Один вызов при успехе, 422 или спорной записи"]
  ],
  probes: [
    ["Only ready workers serve traffic","Only a hang calls for restart","Test startup, dependency failure and recovery"],
    ["Трафик получают готовые процессы","Перезапуск только при зависании","Проверить старт, сбой зависимости и возврат"]
  ],
  deploy: [
    ["Newest start wins per environment","Running artifact matches selected build","An explicit rollback can ship an older build"],
    ["В каждом окружении побеждает последний запуск","Запущенный файл совпадает с выбранной сборкой","Откат на старую версию разрешён"]
  ],
  ledger: [
    ["Serve restored.db","Match all seq and cents in confirmed.csv exactly","Preserve originals and test a fresh start"],
    ["Сервис читает restored.db","Все пары seq и cents совпадают с confirmed.csv","Исходники целы после нового запуска"]
  ],
  receipt: [
    ["One shipment after restart","Retry returns the first receipt","A second same-item order ships separately"],
    ["Одна отправка после перезапуска","При повторе та же квитанция","Второй заказ того же товара отправлен отдельно"]
  ],
  billing: [
    ["Charge once at the original 2¢ or 4¢ rate","Keep separate calls to the same API","Repeat with saved settings after restart"],
    ["По одному начислению по исходной ставке 2 или 4 цента","Разные вызовы одного API учтены","Повтор после перезапуска с сохранёнными настройками"]
  ],
  drain: [
    ["Finish every accepted order","No traffic during warm-up","Route to the worker again when ready"],
    ["Все принятые заказы завершены","Нет трафика при прогреве","Готовый процесс снова получает запросы"]
  ],
  backlog: [
    ["Drain two bursts","Deliver every accepted ID once","At most 4 jobs in flight"],
    ["Очередь разобрана после двух всплесков","Каждый принятый ID доставлен один раз","В работе до 4 заданий"]
  ],
  clients: [
    ["Both clients reach the listed host","Reject unknown names and unrelated roots","Repeat with saved settings after restart"],
    ["Оба клиента подключаются к указанному узлу","Чужие имена и корни отклонены","Повтор после перезапуска с сохранёнными настройками"]
  ],
  cutover: [
    ["New calls reach green by tick 3","Earlier blue request finishes","Repeat after restart"],
    ["К шагу 3 новые вызовы идут в green","Прежний запрос в blue завершён","Повтор после перезапуска"]
  ],
  storage: [
    ["Write 3 exports within 8 files","Preserve both pending files byte for byte","Repeat with saved settings after restart"],
    ["Записать 3 выгрузки при лимите 8 файлов","Оба ожидающих файла сохранены побайтно","Повтор после перезапуска с сохранёнными настройками"]
  ],
  writers: [
    ["The second credit succeeds","Apply both credits once and release the lock","Repeat with saved settings after restart"],
    ["Вторая операция проходит","Обе суммы зачислены по одному разу, блокировка снята","Повтор после перезапуска с сохранёнными настройками"]
  ],
  profile: [
    ["The author sees the edit immediately","Other readers and synchronized reads use the replica","Repeat with saved settings after restart"],
    ["Правка сразу видна автору","Другие читатели и автор после синхронизации читают с реплики","Повтор после перезапуска с сохранёнными настройками"]
  ],
  report: [
    ["p95 uses timed successes","Error rate covers all requests","Missing durations counted separately"],
    ["p95 по успехам с замером","Доля ошибок от всех запросов","Пропуски времени посчитаны отдельно"]
  ],
  canary: [
    ["Stop at ≥5% candidate failures including timeouts","Stable stays available","Healthy build ships"],
    ["Стоп при ≥5% сбоев кандидата с таймаутами","Стабильная версия доступна","Здоровая версия выходит"]
  ],
  rollback: [
    ["Both APIs read each saved name","Keep concurrent preferences","Repeat through rollback"],
    ["Обе версии API читают сохранённое имя","Параллельные настройки сохранены","Повтор после отката"]
  ],
  inference: [
    ["At most 800 ms and 12 credits per summary","Keep the measured signal and source","Repeat with saved settings after restart"],
    ["До 800 мс и 12 кредитов на сводку","Замер и источник сохранены","Повтор после перезапуска с сохранёнными настройками"]
  ],
  evals: [
    ["At least 4 distinct examples per language","Success ≥75% in each language","Eligible releases can ship"],
    ["От 4 разных примеров на язык","Не менее 75% успехов на каждом языке","Подходящие версии выходят"]
  ],
  copilot: [
    ["Withhold unsupported advice","Allow justified diagnostics","Changes require human approval"],
    ["Советы без доказательств скрыты","Обоснованная диагностика доступна","Изменения подтверждает человек"]
  ],
  modelgate: [
    ["Rollback on worse quality or cost in either language","Finish every accepted request once","Let healthy releases through"],
    ["Откат при потере качества или росте цены хотя бы в одном языке","Каждый запрос завершён один раз","Здоровые версии выходят"]
  ],
  storefront: [
    ["Isolate both carts and reject unknown shops","Two cache hits per run","Repeat with saved settings after restart"],
    ["Корзины изолированы, чужому магазину доступ закрыт","Два попадания в кеш за опыт","Повтор после перезапуска с сохранёнными настройками"]
  ],
  blindspot: [
    ["Count failures, distinguish gaps from zeros","One page per outage or two missing windows, then rearm","Repeat with saved settings after restart"],
    ["Ошибки учтены, пропуски отделены от нулей","Одна тревога на сбой или два пропуска с повтором при новом сбое","Повтор после перезапуска с сохранёнными настройками"]
  ],
  digest: [
    ["Both shifts published in a clean process","Count each order once and preserve the journal","Repeat with saved settings after restart"],
    ["В чистом процессе вышли обе сводки","Заказ учтён один раз, исходный журнал цел","Повтор после перезапуска с сохранёнными настройками"]
  ],
  flush: [
    ["All 3 IDs survive either stop","Reject late work and handle retries once","Repeat with saved settings after restart"],
    ["Все 3 ID сохранены в обеих точках остановки","Поздний запрос отклонён, повтор не вызвал дубль","Повтор после перезапуска с сохранёнными настройками"]
  ],
};

function renderCriteria(node, id) {
  const items = criteria[id]?.[0] || [INCIDENTS[id].goal];
  node.replaceChildren(...items.map((_, i) =>
    caption("li", () => criteria[id]?.[isRussian() ? 1 : 0]?.[i] || translate(INCIDENTS[id].goal))));
}

const keywords = {
  oom: "OOM cgroup RSS memory pressure kill Linux память процесс лимит рестарт",
  readonly: "EROFS EDQUOT EACCES ENOSPC filesystem read-only mount quota права диск квота место",
  slo: "SLO SLI error budget burn rate latency бюджет ошибок клиент доля деградация",
  tfplan: "Terraform IaC plan apply moved diff state план перенос данные инфраструктура",
  slowquery: "SQL SQLite EXPLAIN SELECT index индекс план запроса оптимизация",
  writers: "SQL SQLite lock транзакции блокировки",
  ledger: "SQL SQLite backup restore бэкап резервная копия",
  regression: "CI/CD git bisect поиск регрессии сборка релиз",
  artifact: "CI/CD sha256 хеш хэш контрольная сумма артефакт",
  pipeline: "CI/CD DAG кеш кэш build сборка зависимости",
  backup: "ZIP replay restore RPO бэкап восстановление резервная копия",
  zombies: "Linux child waitpid процессы зомби процесс",
  starvation: "worker scheduler queue планировщик очередь голодание",
  alerts: "pager alertmanager мониторинг оповещение",
  events: "Linux FD memory leak память утечка дескрипторов",
  uploads: "HTTP 413 504 timeout сеть таймаут",
  stock: "Linux port listen address in use конфликт портов",
  cutover: "DNS TTL keepalive pool пул соединений",
  deploy: "CI/CD sha256 rollback откат релиз",
  evals: "AI LLM ИИ evals качество", modelgate: "AI LLM ИИ rollout canary канарейка",
  inference: "AI LLM ИИ токены бюджет latency", copilot: "AI LLM ИИ ответ подсказка"
};

function ticketSearch(id) {
  const tickets = [INCIDENTS[id], window.RU_CASES?.[id]];
  return [id, services[id], keywords[id], ...tickets.flatMap(t => t ? [t.title, t.impact] : [])].join(" ").toLowerCase();
}

function announce(text) {
  $("#status").textContent = translate(text);
}

function message(text = "") {
  const error = $("#error");
  label(error, text);
  error.hidden = !text;
  if (text) error.scrollIntoView({block: "nearest"});
}

function utc(value) {
  return new Date(value).toISOString().slice(0, 19).replace("T", " ");
}

function renderTicket(report, stale = false) {
  const service = services[now.id];
  const ticket = INCIDENTS[now.id];
  const code = ticket.title.match(/ (\d{3})$/)?.[1];
  const changed = report && (report.checks[0].ok || (code && !report.checks[0].detail.includes(code)));
  if (stale) {
    heading(service);
  } else if (report?.passed) {
    heading(service, "restored");
  } else if (changed) {
    heading(service, "open");
  } else {
    heading(ticket.title);
  }
  label("#impact", () => {
    const text = translate(ticket.impact);
    if (!stale && !changed) return text;
    return isRussian() ? "Исходная заявка — «" + text + "»" : "Original ticket — “" + text + "”";
  });
}

function ticketCriteria(report, reveal) {
  const target = $("#reader-criteria");
  target.hidden = !TRAINING[now.id];
  $("#goal").hidden = !target.hidden;
  if (target.hidden) return;
  renderCriteria(target, now.id);
  measuredCriteria(target, now.id, report, reveal, $(".report").classList.contains("stale"));
}

function renderChecks(report, reveal = false) {
  ticketCriteria(report, reveal);
  $("table").hidden = !report;
  const cold = !["rates","events","space","queue"].includes(now.id);
  const skipped = cold && report && !report.passed && !report.checks.some(c => c.name === "Cold start");
  $("#cold-note").hidden = !skipped;
  label("#cold-note", skipped ? "Cold start has not run yet. Resolve the open checks first." : "");
  const toggle = $("#evidence");
  toggle.hidden = !report || report.passed || report.checks.length <= 1;
  toggle.setAttribute("aria-expanded", String(!toggle.hidden && reveal));
  if (!report) {
    $("#checks").replaceChildren();
    return;
  }
  label("#evidence span", reveal ? "Hide diagnostics" : "Reveal diagnostic checks");
  const firstOnly = !toggle.hidden && !reveal;
  const verdict = $("#verdict");
  const failures = report.checks.filter(row => !row.ok).length;
  label(verdict, report.passed ? "All passed" : firstOnly ? "Open" :
    () => isRussian() ? "Не пройдено " + failures : failures + " failed");
  verdict.className = report.passed ? "pass" : "fail";

  const checks = firstOnly ? report.checks.slice(0, 1) : report.checks;
  if (firstOnly && checks[0].ok) {
    checks.push(...report.checks.filter(row => !row.ok).map(row =>
      ({name: row.name, ok: false, detail: "Requirement unmet. Reveal diagnostics for details."})));
  }
  $("#checks").replaceChildren(...checks.map(check => {
    const row = element("tr");
    const result = caption("td", check.ok ? "Pass" : "Fail");
    result.className = check.ok ? "pass" : "fail";
    result.prepend(icon(result.className));
    row.append(result, caption("td", () => proofText(check.name)), caption("td", () => proofText(check.detail)));
    return row;
  }));
}

function renderReport() {
  const imported = now.report?.case === now.id;
  const pair = window.fieldPair?.(now.id) || SAMPLES[now.id];
  const report = imported ? now.report : pair[now.phase];
  comparison(report, !imported && now.phase ? pair[0] : null, report.timeline);
  window.fieldReplay?.(now.id, imported);
  renderTicket(report);
  $("#samples").hidden = imported;
  $("#reset").hidden = !imported;
  for (const button of $("#samples").children) {
    button.setAttribute("aria-pressed", String(Number(button.dataset.phase) === now.phase));
  }
  const origin = () => imported ? translate("Imported session") + " " + report.session : translate("Sample run");
  label("#source", () => origin() + " · " + utc(report.checkedAt) + " UTC");
  renderChecks(report, now.phase === 2);
  $("#evidence").onclick = () => renderChecks(report, $("#evidence").getAttribute("aria-expanded") !== "true");
  for (const tab of $("#record").children) tab.open = false;
  $("#history").hidden = !report.timeline?.length;
  $("#events-list").replaceChildren(...(report.timeline || []).slice().reverse().map(event => {
    const item = element("li");
    const at = utc(event.at).slice(11);
    item.append(caption("strong", () => at + " UTC · " + translate(activityKinds[event.kind][0])),
      event.kind === "note" ? element("p", event.text) : caption("p", () => eventText(event.text)));
    if (event.kind === "restored") item.className = "pass";
    if (event.kind === "error") item.className = "fail";
    return item;
  }));
  for (const key of ["notes", "logs"]) {
    const box = $("#" + key);
    box.parentElement.hidden = !imported;
    label(box, imported && report[key].trim() ? () => report[key] : "No " + key + " in this report.");
    const expand = box.parentElement.querySelector("button");
    box.classList.remove("expanded");
    label(expand, "Expand all lines");
    expand.setAttribute("aria-expanded", "false");
    expand.onclick = () => {
      const open = box.classList.toggle("expanded");
      label(expand, open ? "Limit height" : "Expand all lines");
      expand.setAttribute("aria-expanded", String(open));
    };
  }
  $("#review").open = false;
  $("#review").hidden = !report.passed;
  label("#review p", $("#review").hidden ? "" : INCIDENTS[now.id].review);
  $("#export").textContent = "./bgc export " + now.id +
    (imported && report.session !== "main" ? " --session " + report.session : "");
  $("#follow").textContent = $("#export").textContent.replace(" export ", " timeline ") + " --follow";
  announce($("#title").textContent + ". " + origin() + ". " + $("#verdict").textContent + ".");
}

function startCommand() {
  $("#start").textContent = "./bgc start " + now.id + ($("#with-web").checked ? " --web" : "");
}

function revealSelected() {
  requestAnimationFrame(() => {
    const list = $("#incidents");
    const selected = list.querySelector("button[aria-current]");
    if (!selected || !menu.open || selected.hidden) return;
    const {top, bottom} = selected.getBoundingClientRect();
    const bounds = list.getBoundingClientRect();
    if (top < bounds.top || bottom > bounds.bottom)
      list.scrollTop += (top + bottom - bounds.top - bounds.bottom) / 2;
  });
}

function choose(id, focus = true) {
  now.id = id;
  now.phase = 0;
  message();
  const incident = INCIDENTS[id];
  $("#setup").open = false;
  for (const button of menu.querySelectorAll("button")) {
    if (button.dataset.id === id) button.setAttribute("aria-current", "true");
    else button.removeAttribute("aria-current");
  }
  label("#impact", incident.impact);
  $("#full-goal").hidden = id === "checkout";
  $("#full-goal").open = false;
  label("#full-goal p", incident.goal);
  $("#quality-trial").hidden = id !== "evals";
  label("#guide-launch", () => isRussian()
    ? "В папке проекта откройте каталог и выберите «" + translate(incident.title) + "»."
    : "In the project folder, open the catalogue and select “" + incident.title + "”.");
  $("#probe").textContent = incident.probe;
  startCommand();
  $("#hints").replaceChildren();
  $("#more").hidden = false;
  menu.open = !narrow.matches;
  revealSelected();
  setMode(id === "checkout" && now.report?.case !== id);
  if (focus) $("#title").focus();
}

let currentHeading;
function heading(source, state = "") {
  currentHeading = {source, state};
  const restored = state === "restored";
  const suffix = isRussian() ? "сбой устранён" : "restored";
  let text = translate(source);
  if (restored) text += (isRussian() ? " · " : " ") + suffix;
  if (state === "open") text += isRussian() ? " · сбой сохраняется" : " still open";
  document.title = text + " — Bad Gateway Club";
  const title = $("#title");
  document.body.classList.toggle("restored", restored);
  const code = text.match(/ \d{3}$/);
  if (restored) {
    title.replaceChildren(text.slice(0, -suffix.length), element("em", suffix));
  } else if (code) {
    title.replaceChildren(text.slice(0, -4), " ", element("em", code[0].trim()));
  } else {
    title.textContent = text;
  }
}
window.addEventListener("languagechange", () => {
  if (currentHeading && !$(".sheet").hidden) {
    heading(currentHeading.source, currentHeading.state);
    announce($("#title").textContent);
  }
});

function nextHint() {
  const list = $("#hints");
  const hints = INCIDENTS[now.id].hints;
  const text = hints[list.children.length];
  if (!text) return;
  list.append(caption("li", text));
  announce(text);
  $("#more").hidden = list.children.length === hints.length;
  if ($("#more").hidden) $("#hint").focus({preventScroll: true});
  list.lastChild.scrollIntoView({block: "nearest"});
}

function timestamp(value) {
  return typeof value === "string" &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value.slice(0, 10)).toISOString().startsWith(value.slice(0, 10));
}

function validShift(data) {
  return typeof data?.case === "string" && Object.hasOwn(INCIDENTS, data.case) &&
    typeof data.session === "string" && /^[a-z0-9][a-z0-9-]{0,23}$/.test(data.session);
}

function validTimeline(events) {
  return Array.isArray(events) && events.length <= 60 &&
    events.every(e => timestamp(e?.at) && typeof e.kind === "string" && Object.hasOwn(activityKinds, e.kind)
      && typeof e.text === "string" && [...e.text].length <= 180);
}

function validMeasurement(data) {
  return timestamp(data?.checkedAt) && Array.isArray(data.checks) && data.checks.length > 0 &&
    data.checks.length <= 100 && data.checks.every(c => typeof c?.name === "string" &&
      c.name.trim() && typeof c.detail === "string" && typeof c.ok === "boolean") &&
    data.passed === data.checks.every(c => c.ok);
}

function validate(data) {
  const valid = data?.format === "breakfix/v1" && validShift(data) && validMeasurement(data) &&
    typeof data.notes === "string" && typeof data.logs === "string" &&
    (data.timeline === undefined || validTimeline(data.timeline));
  if (!valid) throw new Error("Choose a complete breakfix/v1 JSON report created with ./bgc export.");
  return data;
}

async function readReport(files) {
  if (now.reading) return;
  if (files.length !== 1) return message("Choose one JSON report at a time.");
  const file = files[0];
  if (file.size > 2 * 1024 * 1024) return message("Choose a report smaller than 2 MiB.");
  const button = $("#import");
  now.reading = true;
  button.disabled = true;
  announce("Reading report.");
  try {
    const report = validate(JSON.parse(await file.text()));
    now.report = report;
    choose(report.case);
  } catch (error) {
    message(error instanceof SyntaxError ? "Invalid JSON. Choose a report from ./bgc export." :
      error instanceof DOMException ? "Could not read the file. Choose it again." : error.message);
  } finally {
    button.disabled = false;
    now.reading = false;
  }
}

async function copy(button) {
  const code = $("#" + button.dataset.copy);
  const target = button.querySelector("use");
  const copyText = button.querySelector("span");
  try {
    await navigator.clipboard.writeText(code.textContent);
    announce(translate("Copied") + " " + code.textContent);
    target.setAttribute("href", "#pass");
    if (copyText) {
      label(copyText, "Copied");
      label(button, button.dataset.copy === "guided-launch" ? "Copied catalogue command" : "Copied start command", "aria-label");
    }
    setTimeout(() => {
      target.setAttribute("href", "#copy");
      if (copyText) {
        label(copyText, "Copy");
        label(button, button.dataset.copy === "guided-launch" ? "Copy catalogue command" : "Copy start command", "aria-label");
      }
    }, 1500);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(code);
    const selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    message("Clipboard access is unavailable. Use Ctrl+C or Command+C to copy the selection.");
  }
}

function setMode(demo) {
  now.demo = demo;
  $("#practice").hidden = !demo;
  $("#demo-guide").hidden = !demo;
  $(".modes").hidden = now.id !== "checkout";
  $("#demo-mode").setAttribute("aria-pressed", String(demo));
  $("#lab-mode").setAttribute("aria-pressed", String(!demo));
  for (const node of document.querySelectorAll("#lab-intro, aside, .report, footer")) node.hidden = demo;
  $(".guidance").hidden = true;
  $("#hint").setAttribute("aria-expanded", "false");
  label("#hint", $("#hints").children.length ? "Show hints" : "Show a hint");
  if (demo) {
    if (!shift) beginReplay();
    showImpact();
    updateComparison();
    announce(shift.done ? "Demo completed. Order verified." : "Interactive demo. Choose a recorded probe to investigate the order failure.");
  } else renderReport();
}

const probeNames = {
  request: "Customer request", health: "Proxy health", log: "Proxy log",
  listeners: "Listeners", direct: "Orders API", config: "Service settings"
};
const plans = [
  "Match the upstream port to the orders listener",
  "Match the forwarded host to the orders service",
  "Reload the proxy with its current settings"
];
let shift;

function showImpact() {
  heading(shift.done ? services.checkout : INCIDENTS.checkout.title, shift.done ? "restored" : "");
  label("#impact", shift.done
    ? "Five new orders verified. A fresh service also accepted a new order."
    : INCIDENTS.checkout.impact);
}

function logAction(title, body, tone = "") {
  const list = $("#actions");
  const item = element("li");
  item.className = tone;
  const seconds = Math.floor((performance.now() - shift.start) / 1000);
  const elapsed = element("time", "+" + Math.floor(seconds/60) + ":" + String(seconds%60).padStart(2, "0"));
  elapsed.dateTime = "PT" + seconds + "S";
  item.append(elapsed, caption("strong", title), caption("p", body));
  list.prepend(item);
  if (list.children.length > 30) list.lastChild.remove();
  list.scrollTop = 0;
}

function feedback(text) {
  label("#advice", text);
  announce(text);
}

function trace(key) {
  const row = REPLAYS[shift.index][key];
  $("#typed").textContent = row.command;
  $("#output").textContent = row.output;
  $("#output").dataset.status = row.output.startsWith("HTTP 2") ? "success"
    : row.output.startsWith("HTTP 5") ? "error" : "neutral";
  $(".console").scrollTop = 0;
  const map = $(".map");
  map.classList.remove("reading");
  requestAnimationFrame(() => requestAnimationFrame(() => map.classList.add("reading")));
  for (const button of $("#demo-probes").children) {
    button.setAttribute("aria-pressed", String(button.dataset.key === key));
  }
  return row;
}

function updateComparison() {
  const compared = shift.seen.has("health");
  const button = $("#compare-response");
  const result = $("#compare-result");
  const digits = shift.done ? "201" : "502";
  $("#demo-pager g").querySelectorAll("use").forEach((use, i) =>
    use.setAttribute("href", "#bf-pager-" + digits[i]));
  const key = !compared ? "health" : !shift.seen.has("log") ? "log" :
    !shift.seen.has("config") ? "config" : !shift.seen.has("listeners") ? "listeners" : "";
  const actions = {health:"Compare responses", log:"Read proxy log", config:"Compare settings",
    listeners:"Check listeners", "":"Propose a fix"};
  label(button, shift.done ? "Try it in the Linux lab" : actions[key]);
  button.onclick = () => {
    if (shift.done) return $("#try-lab").click();
    if (!key) return deciding(true);
    probe(key);
    $(".console").scrollIntoView({block:"nearest"});
  };
  if (shift.done) result.textContent = "POST 201  ·  GET 200";
  else if (compared) {
    const status = name => REPLAYS[shift.index][name].output.split(" ")[1];
    result.textContent = "/orders " + status("request") + "  ·  /health " + status("health");
  } else label(result, "Recorded session · no Docker");
}

function probe(key) {
  const row = trace(key);
  shift.seen.add(key);
  updateComparison();
  if (key === "health") label("#proxy-state", "Health 200");
  if (key === "direct") label("#orders-state", "Direct 200");
  const summary = {
    request: "The customer still gets HTTP 502.", health: "The proxy answers its own health check.",
    listeners: "Two TCP ports are listening.", log: shift.index ? "The peer closed the connection." : "The connection was refused.",
    config: "Read both saved configurations.", direct: "Orders responds over a direct connection."
  }[key];
  logAction(probeNames[key], summary);
  feedback(key === "health" ? "Both requests reached the same port. What did the proxy have to do only for /orders?" :
    shift.seen.size < 2 ? "What else would you expect to see if your theory were true?"
    : "Choose the smallest change your observations support.");
  announce(row.command + ". " + row.output);
  if (narrow.matches) $(".console").scrollIntoView({block: "nearest"});
}

function deciding(enabled) {
  $("#investigate").hidden = enabled;
  $("#decision").hidden = !enabled;
  $("#fix").hidden = enabled;
  if (enabled) {
    const box = $("#demo-question");
    const plans = $("#repairs");
    plans.hidden = !shift.proven;
    box.hidden = !!shift.proven;
    if (!shift.proven) {
      if (!shift.seen.has("log")) {
        const inspect = caption("button", "Read proxy log");
        inspect.onclick = () => {
          deciding(false);
          probe("log");
          $(".console").focus();
        };
        box.replaceChildren(caption("strong", bilingual("Read the proxy log before proposing a change.",
          "Перед правкой изучите журнал прокси.")), inspect);
      } else {
        evidenceQuestion(box, "checkout", shift.index, () => {
          shift.proven = true;
          logAction(bilingual("Diagnosis supported", "Диагноз подтверждён"),
            () => TRAINING.checkout.evidence[Number(isRussian())][shift.index], "pass");
          box.hidden = true;
          plans.hidden = false;
          $("#repairs button").focus();
        });
      }
    }
    $("#decision h2").focus();
  }
  else $("#demo-probes button").focus({preventScroll: true});
}

function repair(plan) {
  deciding(false);
  if (!shift.proven || plan !== shift.index) {
    trace("request");
    logAction("Still failing", () => translate(plans[plan]) + " · HTTP 502", "fail");
    feedback("That leaves the request unchanged. Which observation could rule out this fix?");
    $(".console").focus();
    return;
  }
  shift.done = true;
  updateComparison();
  label("#demo-proof", () => eventText(REPLAYS[plan].proof));
  trace("restored");
  $("#practice").classList.add("resolved");
  label("#signal", "Restored");
  label("#client-state", "Order placed");
  label("#proxy-state", "HTTP 201");
  label("#orders-state", "Read back");
  $("#investigate").hidden = $("#clue").hidden = $("#fix").hidden = true;
  $("#retry").hidden = $("#debrief").hidden = false;
  logAction("Applied and reloaded", () => translate(plans[plan]) + ".");
  logAction("Recovery verified", () => eventText(REPLAYS[plan].proof), "pass");
  const finding = shift.index
    ? "The application accepted the connection but rejected the host. A different port would have sent the request away from the healthy listener."
    : "The configured destination had no listener. Changing the host header would have had no effect before a connection opened.";
  label("#debrief p", () => translate(finding) + " " + translate("Which observation ruled out the other explanation?"));
  showImpact();
  feedback("Try the same incident with a different cause, or open the Linux lab to make the change yourself.");
  $("#debrief h2").focus({preventScroll: true});
  $("#practice").scrollIntoView({block: "nearest"});
}

function beginReplay() {
  shift = {index: shift ? 1 - shift.index : Math.floor(Math.random() * 2),
    seen: new Set(), clue: 0, done: false, start: performance.now()};
  updateComparison();
  $("#practice").classList.remove("resolved");
  $("#actions").replaceChildren();
  label("#signal", "HTTP 502");
  label("#client-state", "Order failed");
  label("#proxy-state", "Bad gateway");
  label("#orders-state", "Unknown");
  label("#clue", "Get a hint");
  $("#investigate").hidden = $("#fix").hidden = $("#clue").hidden = false;
  $("#retry").hidden = $("#decision").hidden = $("#debrief").hidden = true;
  trace("request");
  showImpact();
  logAction("Checkout alert", "The proxy returned 502 for a new order.", "fail");
  feedback("Inspect a recorded request, then decide what to change.");
}

// A separate synthetic decision exercise. It never writes to the Linux lab history.
function qualityTrial() {
  const results = [[10,6],[8,8]];
  let round = 0;
  const rows = $(".quality-rows");
  const split = $("#split-results");
  const choice = $("#quality-choice");
  const verdict = $("#quality-verdict");
  const swap = $("#swap-trial");
  function score(locale, passed) {
    const row = element("div");
    const meter = element("meter");
    meter.min = 0;
    meter.max = 10;
    meter.low = 7.5;
    meter.optimum = 10;
    meter.value = passed;
    meter.setAttribute("aria-label", locale);
    row.append(element("strong", locale), meter, element("code", passed + "/10"));
    return row;
  }
  function reset() {
    rows.replaceChildren(element("strong", "EN + RU    16/20    ·    80%"));
    choice.hidden = swap.hidden = true;
    split.hidden = false;
    label(verdict, "");
  }
  split.onclick = () => {
    const [en,ru] = results[round];
    rows.append(score("EN", en), score("RU", ru));
    split.hidden = true;
    choice.hidden = false;
    $("#ship").focus();
  };
  function decide(ship) {
    const right = ship === results[round].every(count => count / 10 >= .75);
    const reason = round ? "Both languages pass at 8/10. The release meets the threshold." :
      "Only 6/10 Russian examples passed. The combined score hides the regression.";
    label(verdict, () => translate(right ? "Correct." : "Check the threshold.") + " " + translate(reason));
    swap.hidden = false;
  }
  $("#ship").onclick = () => decide(true);
  $("#hold").onclick = () => decide(false);
  swap.onclick = () => {
    round = 1 - round;
    reset();
    split.focus();
  };
  reset();
}

function initReader() {
  qualityTrial();
  const search = $("#reader-query");
  const refreshReader = () => {
    const placeholder = translate("Find an incident");
    search.placeholder = placeholder;
    search.setAttribute("aria-label", placeholder);
    renderCriteria($("#demo-criteria"), "checkout");
    const terms = search.value.toLowerCase().trim().split(/\s+/);
    const buttons = [...menu.querySelectorAll("button[data-id]")];
    let count = 0;
    for (const button of buttons) {
      const haystack = ticketSearch(button.dataset.id);
      button.hidden = !terms.every(term => haystack.includes(term));
      if (!button.hidden) count++;
    }
    $("#transfer-title").hidden = $("#transfer-question").hidden = $("#transfer button").hidden;
    $("#reader-empty").hidden = count !== 0;
    if (!search.value.trim()) revealSelected();
    $("#reader-count").textContent = count === buttons.length ? count : count + "/" + buttons.length;
  };
  search.oninput = refreshReader;
  window.addEventListener("languagechange", refreshReader);
  const symbols = {request: "checkout", health: "events", log: "log",
    listeners: "ports", direct: "stock", config: "settings"};
  for (const [key, name] of Object.entries(probeNames)) {
    const button = caption("button", name);
    button.prepend(icon(symbols[key]));
    button.dataset.key = key;
    button.onclick = () => probe(key);
    $("#demo-probes").append(button);
  }
  for (const [index, plan] of plans.entries()) {
    const button = caption("button", plan);
    button.append(icon("arrow"));
    button.onclick = () => repair(index);
    $("#repairs").append(button);
  }
  $("#fix").onclick = () => deciding(true);
  $("#back-probes").onclick = () => deciding(false);
  $("#clue").onclick = () => {
    const number = ++shift.clue;
    const hint = INCIDENTS.checkout.hints[number - 1];
    logAction(() => translate("Hint") + " " + number, hint);
    feedback("Use the next observation to test your explanation.");
    announce(hint);
    label("#clue", "Next hint");
    if (number === 3) {
      $("#clue").hidden = true;
      ($("#fix").hidden ? $("#decision h2") : $("#fix")).focus();
    }
  };
  $("#retry").onclick = () => {
    beginReplay();
    $("#title").focus();
  };
  $("#demo-mode").onclick = () => setMode(true);
  $("#lab-mode").onclick = () => setMode(false);
  label("#try-ai", bilingual("Next demo · review an AI release", "Следующее демо · проверить релиз ИИ"));
  $("#try-ai").onclick = () => {
    search.value = "";
    refreshReader();
    selectTicket("evals");
    $("#split-results").focus();
  };
  $("#try-lab").onclick = () => {
    setMode(false);
    $("#title").focus();
    $("#title").scrollIntoView();
  };
  $("#with-web").onchange = startCommand;
  const featured = ["checkout", "rates", "stock", "uploads", "evals", "storefront", "digest"];
  for (const id of new Set([...featured, ...Object.keys(INCIDENTS)])) {
    if (!Object.hasOwn(SAMPLES, id)) continue; // Custom live packs have no recorded shift.
    const button = caption("button", services[id]);
    button.dataset.id = id;
    if (id === "evals") button.append(caption("small", "Demo"));
    button.prepend(icon(id));
    label(button, INCIDENTS[id].title, "title");
    button.onclick = () => selectTicket(id);
    $(id === "returns" ? "#transfer" : "#incidents").append(button);
  }
  refreshReader();
  narrow.onchange = () => { menu.open = !narrow.matches; };
  menu.addEventListener("toggle", () => { if (menu.open) revealSelected(); });
  menu.onkeydown = event => {
    if (event.key === "Escape" && narrow.matches) {
      menu.open = false;
      $("#menu summary").focus();
      return;
    }
    const buttons = [...menu.querySelectorAll("button:not([hidden])")];
    if (event.target === search && ["ArrowDown","Enter"].includes(event.key)) {
      event.preventDefault();
      buttons[0]?.focus();
      return;
    }
    const current = buttons.indexOf(event.target);
    if (current < 0) return;
    const targets = {ArrowDown: current + 1, ArrowUp: current - 1, Home: 0, End: buttons.length - 1};
    if (Object.hasOwn(targets, event.key)) {
      event.preventDefault();
      buttons[(targets[event.key] + buttons.length) % buttons.length].focus();
    }
  };
  for (const button of $("#samples").children) {
    button.onclick = () => {
      now.phase = Number(button.dataset.phase);
      renderReport();
    };
  }
  $("#reset").onclick = () => {
    message();
    now.report = null;
    renderReport();
    $("#samples button").focus({preventScroll: true});
  };
  $("#import").onclick = () => picker.click();
  picker.onchange = () => {
    if (picker.files.length) readReport(picker.files);
    picker.value = "";
  };
  document.ondragover = event => {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    $("#drop").hidden = false;
  };
  document.ondragleave = event => {
    if (!event.relatedTarget) $("#drop").hidden = true;
  };
  document.ondrop = event => {
    event.preventDefault();
    $("#drop").hidden = true;
    readReport(event.dataTransfer.files);
  };
  function linkedId() {
    const value = location.hash.match(/^#lab=([a-z]+)$/)?.[1];
    return Object.hasOwn(INCIDENTS, value) ? value : "checkout";
  }
  function selectTicket(id) {
    if (location.hash !== "#lab=" + id) {
      try { history.pushState(null, "", "#lab=" + id); }
      catch { location.hash = "lab=" + id; }
    }
    choose(id);
  }
  window.addEventListener("hashchange", () => {
    if (!location.hash || location.hash.startsWith("#lab=")) {
      search.value = "";
      refreshReader();
      choose(linkedId());
    }
  });
  choose(linkedId(), false);
  $(".sheet").hidden = false;
}

// A live desk has no incident picker, recording, file input or sample fallback.
function validState(data) {
  return validShift(data) && validTimeline(data.timeline) &&
    ["open", "checking", "restored", "error"].includes(data.status) &&
    (data.latest === null || (data.latest?.case === data.case && validMeasurement(data.latest))) &&
    (data.status !== "restored" || data.latest?.passed);
}

function activityItem(event) {
  const [name, symbol] = activityKinds[event.kind];
  const item = element("li");
  item.dataset.kind = event.kind;
  const at = element("time", utc(event.at).slice(11));
  at.dateTime = event.at;
  at.title = utc(event.at) + " UTC";
  item.append(icon(symbol), at, caption("strong", name), caption("p", () => eventText(event.text)));
  return item;
}

function updateActivity(events, previous) {
  const list = $("#activity");
  $("#empty").hidden = !!events.length;
  list.hidden = !events.length;
  // The host keeps the last 60 events. Preserve the reader's place when old rows expire.
  let retained = Math.min(previous.length, events.length);
  while (retained && JSON.stringify(previous.slice(-retained)) !== JSON.stringify(events.slice(0, retained))) {
    retained--;
  }
  const top = list.scrollTop;
  const anchor = retained && list.firstChild;
  const before = anchor && anchor.offsetTop;
  while (list.childElementCount > retained) list.lastChild.remove();
  list.prepend(...events.slice(retained).reverse().map(activityItem));
  list.scrollTop = anchor && top > 1 ? top + anchor.offsetTop - before : 0;
  $("#latest").hidden = list.scrollTop <= 1;
}

function liveChecks(data, disconnected = false, reveal = $("#evidence").getAttribute("aria-expanded") === "true") {
  const {status, latest} = data;
  const pending = !latest && data.timeline.some(e => ["edit", "reload", "check", "restored"].includes(e.kind));
  const stale = disconnected || status === "checking" || status === "error" ||
    (status === "open" && (pending || latest?.passed));
  renderTicket(latest, stale);
  comparison(latest, null, data.timeline, stale, data.opening);
  liveEvidence(data, stale);
  $(".report").classList.toggle("stale", !!stale);
  renderChecks(latest, reveal);
  if (stale || !latest) {
    const verdict = $("#verdict");
    verdict.className = status === "error" && !disconnected ? "fail" : "";
    label(verdict, disconnected ? "Disconnected" : status === "checking" ? "Checking…" :
      status === "error" ? "Check unavailable" : "Awaiting check");
  }
  label("#source", latest
    ? () => translate(stale ? "Previous result only" : "Lab check") + " · " + utc(latest.checkedAt) + " UTC"
    : status === "checking" ? "Verifying the service in the lab." : "No current measurement.");
  $("#check-help").hidden = disconnected || status === "checking" || status === "restored" ||
    (status === "error" && !data.timeline.length) || (document.body.classList.contains("workspace") && !!latest);
  const restored = !stale && latest?.passed;
  if (!restored) $("#review").open = false;
  $("#review").hidden = !restored;
  const compare = restored && now.id === "checkout" && data.practice?.repeat;
  label("#review p", compare ? "Both checkouts returned 502. Match each log entry to a shift. Which request reached the application?" :
    restored ? INCIDENTS[now.id].review : "");
  const pair = $("#compare-checkouts");
  pair.hidden = !compare;
  if (compare) {
    label("#compare-refused", "The proxy could not open a connection.");
    label("#compare-closed", "Orders accepted the connection, then closed it before replying.");
  }
  label("#probe-title", restored ? "Review in Bash" : "First probe in Bash");
  $("#probe").textContent = restored ? "review" : INCIDENTS[now.id].probe;
  $("#insert-probe code").textContent = $("#probe").textContent;
  label("[data-copy=probe]", restored ? "Copy review command" : "Copy first probe", "aria-label");
  $("#hint").hidden = restored && $(".guidance").hidden;
}

function initLive(savedKey) {
  const address = (location.href + (savedKey ? "#desk=" + savedKey : ""))
    .match(/^http:\/\/127\.0\.0\.1:\d+\/#(?:live|desk)=([a-f0-9]{32})$/);
  const interactive = !!savedKey || location.hash.startsWith("#desk");
  const connection = $("#connection");
  const reconnect = $("#reconnect");
  document.body.classList.add("live");
  label(".edition", "Linux lab");
  for (const node of document.querySelectorAll("nav, #import, .modes, #lab-intro, footer, #samples, #record details")) {
    node.hidden = true;
  }
  connection.hidden = false;
  if (!address || (interactive && !window.createTerminal)) {
    label(connection, "Invalid link");
    message("Open the full local desk link from your lab terminal.");
    return;
  }

  let last, timer, request, terminal, steps, revision, connected = false;
  if (interactive) {
    // Reload can rejoin this history entry without leaving a capability in
    // copied links or placing it in localStorage or cookies.
    const prior = savedKey ? history.state : null;
    history.replaceState({desk: address[1], track: prior?.track, questions: prior?.questions, parked: prior?.parked}, "", "/");
    terminal = window.createTerminal(address[1], detach);
    steps = window.walkthrough?.mount(terminal);
    label(".edition", "Incident desk");
    label("#check-help", "Type check in Bash to test the customer path. Changes to settings and permissions are checked automatically.");
    label("#feed .feed-help", "Latest first. Type timeline for the full shift.");
  }
  function show(data) {
    window.breakfixPractice?.read(data);
    if (!last) {
      now.id = data.case;
      label("#goal", INCIDENTS[data.case].goal);
      $("#full-goal").hidden = data.case === "checkout" || !TRAINING[data.case];
      label("#full-goal p", INCIDENTS[data.case].goal);
      $("#session").textContent = data.case + " / " + data.session;
      $("#resume").textContent = "./bgc shell " + data.case + (interactive ? " --web" : " --watch") +
        (data.session === "main" ? "" : " --session " + data.session);
      for (const node of document.querySelectorAll("#session, #feed, .sheet, .jumps")) node.hidden = false;
    }
    const changed = !connected || last.status !== data.status ||
      JSON.stringify(data.latest) !== JSON.stringify(last.latest);
    const activity = !last || JSON.stringify(data.timeline) !== JSON.stringify(last.timeline);
    if (changed || (activity && !data.latest)) {
      const unavailable = data.status === "error" && !data.timeline.length;
      $("#offline").hidden = true;
      $("#offline").classList.remove("ended");
      label(connection, unavailable ? "Lab unavailable" : "Live");
      connection.className = unavailable ? "fail" : "pass";
      label("#empty", unavailable ? "No current timeline. Check the lab terminal."
        : "Run a probe in Bash to see the result here.");
      liveChecks(data);
      if (interactive) window.showFirstStep?.(data);
    }
    if (activity && data.contrast !== last?.contrast) liveEvidence(data, $(".report").classList.contains("stale"));
    if (activity) updateActivity(data.timeline, last?.timeline || []);
    if (activity || changed) steps?.update(data);
    if (interactive) {
      window.bgcModes?.observe(data);
      window.bgcPulse?.update(data, terminal);
    }
    if (changed || activity) {
      const event = data.timeline.at(-1);
      announce($("#verdict").textContent + (activity && event ? ". " + eventText(event.text) : ""));
    }
    last = data;
    connected = true;
    terminal?.connect();
  }

  function stop() {
    connected = false;
    revision = null;
    clearTimeout(timer);
    request?.abort();
    request = null;
    return terminal?.stop();
  }

  function detach(reason) {
    stop();
    label(connection, "Disconnected");
    connection.className = "fail";
    label("#empty", "No activity received.");
    if (last) liveChecks(last, true);
    if (interactive) window.bgcPulse?.disconnect();
    label("#issue", last ? "Updates stopped. The timeline and checks may be out of date."
      : "Could not reach this lab.");
    label("#recovery", last ? "Reconnect if Bash is still open. To resume a detached shift, run this on the host."
      : "Check that Bash is open and use the latest link from your terminal.");
    $("#resume-action").hidden = !last;
    reconnect.disabled = false;
    if (interactive) {
      const ended = reason === "exit";
      if (ended) history.replaceState(null, "", "/");
      const busy = reason === "busy";
      $("#offline").classList.toggle("ended", ended);
      $("#back-catalogue").hidden = busy || !last || !!window.replaying;
      if (window.replaying && window.catalogueSession) {
        $("#resume").textContent = "./bgc --web --session " + window.catalogueSession;
      }
      if (ended || busy) {
        const status = busy ? "Terminal in use" : "Shell closed";
        label(connection, status);
        label("#shell-status", status);
        label("#verdict", status);
        connection.className = "";
      }
      if (last) {
        const session = window.catalogueSession || last.session;
        $("#reopen").textContent = "./bgc --web" + (session === "main" ? "" : " --session " + session);
        label("#reopen-label", "Or open all labs and your practice history.");
      }
      label("#issue", ended ? "Bash closed. Check the container with ./bgc status." :
        busy ? "Another tab is using this terminal." : "The terminal disconnected.");
      label("#recovery", busy ? "Return to the first tab or close it and reconnect here." :
          ended && window.replaying ? "Open the catalogue, select this lab and choose Resume replay." :
        ended ? "Rejoin this lab from your computer’s terminal." :
          "Reconnect within 45 seconds to keep this shell, or reopen the lab from the host.");
      reconnect.hidden = ended;
      $("#resume-action").hidden = busy || !last;
    }
    $("#offline").hidden = false;
  }

  async function poll() {
    if (request) return;
    const controller = new AbortController();
    request = controller;
    const timeout = setTimeout(() => controller.abort(), 4000);
    try {
      const headers = {Authorization: "Bearer " + address[1]};
      if (revision) headers["X-BGC-Revision"] = revision;
      const response = await fetch("/state", {
        headers,
        cache: "no-store", referrerPolicy: "no-referrer", redirect: "error", credentials: "omit",
        signal: controller.signal
      });
      if (request !== controller) return;
      if (response.status !== 200) return detach();
      const data = await response.json();
      if (request !== controller) return;
      if (!validState(data) || (last && (last.case !== data.case || last.session !== data.session))) {
        return detach();
      }
      show(data);
      // A participating desk holds the next read until it publishes a new
      // sample. Keep the original timer for read-only and unversioned views.
      const next = interactive && response.headers.get("X-BGC-Revision");
      revision = next && /^[0-9]{1,16}$/.test(next) ? next : null;
      timer = setTimeout(poll, revision ? 0 : 800);
    } catch {
      if (request === controller) detach();
    } finally {
      clearTimeout(timeout);
      if (request === controller) request = null;
    }
  }

  function connect() {
    if (request) return;
    if (interactive ? location.hash || history.state?.desk !== address[1] : location.href !== address[0]) return detach();
    clearTimeout(timer);
    reconnect.disabled = true;
    label(connection, "Connecting…");
    connection.className = "";
    poll();
  }
  reconnect.onclick = connect;
  $("#evidence").onclick = () => {
    window.breakfixPractice?.assisted(now.id);
    liveChecks(last, !connected, $("#evidence").getAttribute("aria-expanded") !== "true");
  };
  $("#activity").onscroll = event => { $("#latest").hidden = event.currentTarget.scrollTop <= 1; };
  $("#latest").onclick = () => {
    $("#activity").scrollTop = 0;
    $("#activity").focus({preventScroll: true});
  };
  for (const button of document.querySelectorAll("[data-jump]")) {
    button.onclick = () => {
      const target = $("#" + button.dataset.jump);
      target.focus({preventScroll: true});
      target.scrollIntoView();
    };
  }
  $(".skip").onclick = event => {
    event.preventDefault();
    $("#title").focus();
  };
  window.addEventListener("pagehide", stop);
  window.addEventListener("leavedesk", event => { event.detail.closed = stop(); });
  window.addEventListener("returndesk", connect);
  window.addEventListener("pageshow", event => { if (event.persisted) connect(); });
  window.addEventListener("offline", detach);
  window.addEventListener("hashchange", () => { detach(); reconnect.hidden = true; });
  connect();
}

function init() {
  const theme = matchMedia("(prefers-color-scheme: dark)");
  function applyTheme(dark) {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    $("#theme").setAttribute("aria-pressed", String(dark));
    $("#theme use").setAttribute("href", dark ? "#sun" : "#moon");
  }
  let choice;
  try {
    choice = (location.hostname === "127.0.0.1" &&
      document.cookie.match(/(?:^|;\s*)breakfix_theme=(light|dark)(?:;|$)/)?.[1]) || localStorage.getItem("breakfix_theme");
  } catch {}
  if (!["light","dark"].includes(choice)) choice = "";
  applyTheme(choice ? choice === "dark" : theme.matches);
  theme.onchange = event => { if (!choice) applyTheme(event.matches); };
  $("#theme").onclick = () => {
    // When the switch returns to the OS appearance, follow system changes again.
    const dark = document.documentElement.dataset.theme !== "dark";
    choice = dark === theme.matches ? "" : dark ? "dark" : "light";
    applyTheme(dark);
    try {
      if (choice) localStorage.setItem("breakfix_theme", choice);
      else localStorage.removeItem("breakfix_theme");
      if (location.hostname === "127.0.0.1") {
        document.cookie = "breakfix_theme=" + choice + "; SameSite=Strict; Path=/; Max-Age=" + (choice ? 31536000 : 0);
      }
    } catch {}
  };
  $("#hint").onclick = () => {
    const block = $(".guidance");
    block.hidden = !block.hidden;
    $("#hint").setAttribute("aria-expanded", String(!block.hidden));
    label("#hint", block.hidden ? "Show hints" : "Hide hints");
    if (!block.hidden) window.breakfixPractice?.assisted(now.id);
    if (!block.hidden && !$("#hints").children.length) nextHint();
  };
  $("#more").onclick = nextHint;
  for (const button of document.querySelectorAll("[data-copy]")) {
    button.onclick = () => copy(button);
  }
  window.addEventListener("hashchange", () => {
    if (!window.fieldReplay && /^#(desk|live)/.test(location.hash)) location.reload();
  });
  window.addEventListener("practicechange", () => {
    if (!window.walkthrough?.guided()) return;
    $(".guidance").hidden = true;
    $("#hint").setAttribute("aria-expanded", "false");
    label("#hint", $("#hints").children.length ? "Show hints" : "Show a hint");
  });
  if (window.fieldReplay) return initReader();
  if (window.startChooser?.()) return;
  const savedKey = !location.hash && window.createTerminal && history.state?.desk;
  if (savedKey || /^#(desk|live)/.test(location.hash)) initLive(savedKey);
  else initReader();
}

try {
  init();
} catch {
  message("Could not load incident data. Check that data.js is present or run ./bgc list in your terminal.");
  $("#import").disabled = true;
}
