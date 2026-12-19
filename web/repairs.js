"use strict";

// Portable reader only. Each pair describes the rejected and accepted runs
// in the synthetic matrix. Keep solution text out of the learner's container.
const REPAIRS = {
  checkout: [
    ["Save the new upstream port", "Сохранить новый порт приложения"],
    ["Apply the new port to the running proxy", "Применить новый порт на работающем прокси"]
  ],
  rates: [
    ["Allow every process to read the region file", "Открыть файл региона для чтения всем процессам"],
    ["Allow only the owner to read the file", "Дать чтение только владельцу"]
  ],
  stock: [
    ["Save the client port in the service file", "Записать порт клиента в настройки сервиса"],
    ["Load the saved address in the running process", "Применить сохранённый адрес в работающем процессе"]
  ],
  space: [
    ["Create a new file at the original log path", "Создать новый файл по прежнему пути журнала"],
    ["Have the writer reopen its log", "Попросить процесс заново открыть журнал"]
  ],
  events: [
    ["Cap resource use and suspend journal writes", "Ограничить ресурсы и приостановить запись журнала"],
    ["Bound retention between batches and keep writing", "Ограничить хранение между пакетами и продолжить запись"]
  ],
  returns: [
    ["Restore the host name sent to the application", "Вернуть имя хоста в запросе к приложению"],
    ["Allow enough room for the response headers", "Увеличить лимит для заголовков ответа"]
  ],
  delivery: [
    ["Group shipments by product", "Объединять отправки по товару"],
    ["Group shipments by order ID", "Объединять отправки по номеру заказа"]
  ],
  uploads: [
    ["Allow the complete transfer and accept up to 2048 bytes", "Передавать файл целиком и принимать до 2048 байт"],
    ["Allow the complete transfer and accept up to 1024 bytes", "Передавать файл целиком и принимать до 1024 байт"]
  ],
  queue: [
    ["Give all workers access to the active spool", "Открыть рабочую очередь для всех процессов"],
    ["Reserve the active spool for its owner", "Дать доступ к рабочей очереди только владельцу"]
  ],
  prices: [
    ["Serve every request directly from the catalogue", "Брать цену из каталога при каждом запросе"],
    ["Discard the cached price when its product changes", "Сбрасывать цену в кеше после изменения товара"]
  ],
  rollout: [
    ["Keep three reachable replicas in rotation", "Направлять трафик трём доступным репликам"],
    ["Restore the rotation across all four live ports", "Вернуть в ротацию все четыре рабочих порта"]
  ],
  papers: [
    ["Retry interrupted jobs by appending to the journal", "При повторе прерванного задания дописывать строку в журнал"],
    ["Retry interrupted jobs and enforce unique document IDs", "Повторять прерванные задания с проверкой номера документа"]
  ],
  coupon: [
    ["End every offer at midnight UTC", "Завершать все акции в полночь по UTC"],
    ["Use midnight in the store’s local time zone", "Завершать акцию в полночь по времени магазина"]
  ],
  alerts: [
    ["Page as soon as the error rate reaches 5%", "Вызывать дежурного при первом достижении 5%"],
    ["Wait three minutes and notify on state changes", "Дождаться трёх минут и уведомлять при смене состояния"]
  ],
  latency: [
    ["Count timed successes and report the longest one", "Посчитать успешные запросы с замером и взять самый долгий"],
    ["Count timed successes and take the nearest rank for p95", "Взять замеры успешных запросов на позиции ⌈0,95 × N⌉"]
  ],
  retries: [
    ["Disable retries at both layers", "Отключить повторы на обоих уровнях"],
    ["Allow a single retry for a safe read", "Оставить один повтор безопасного чтения"]
  ],
  probes: [
    ["Stop routing to unready workers and disable restarts", "Убрать трафик с неготовых процессов и отключить перезапуски"],
    ["Route by readiness and restart on a lost worker heartbeat", "Управлять трафиком по готовности, а перезапуском по сигналу жизни процесса"]
  ],
  deploy: [
    ["Always prefer the highest version number", "Всегда выбирать старшую версию"],
    ["Apply the latest intent per environment and pin its file", "Выбирать последнее задание каждого окружения и закреплять его файл"]
  ],
  ledger: [
    ["Serve a copy of the earliest readable snapshot", "Подключить копию самого раннего читаемого снимка"],
    ["Copy the snapshot that matches every confirmed payment", "Сверить каждую сумму и подключить копию совпавшего снимка"]
  ],
  receipt: [
    ["Persist receipts by product code", "Сохранять квитанции по коду товара"],
    ["Persist receipts by order number", "Сохранять квитанции по номеру заказа"]
  ],
  billing: [
    ["Charge once per API route at the event rate", "Считать одно начисление на маршрут по тарифу события"],
    ["Charge once per event at its own rate", "Считать одно начисление на событие по его тарифу"]
  ],
  drain: [
    ["Finish earlier orders and keep the new worker out of rotation", "Закончить старые заказы и оставить новый процесс вне ротации"],
    ["Finish earlier orders and admit the new worker after warmup", "Закончить старые заказы и включить новый процесс после прогрева"]
  ],
  backlog: [
    ["Keep consuming and evict old work on overflow", "Обрабатывать постоянно, вытеснять старые задачи при переполнении"],
    ["Keep consuming and retry when capacity returns", "Обрабатывать постоянно, повторять при появлении места"]
  ],
  clients: [
    ["Bridge the trust chain and accept any host name", "Достроить цепочку доверия и принимать любое имя узла"],
    ["Bridge the chain and list the supported host names", "Достроить цепочку и перечислить разрешённые имена"]
  ],
  cutover: [
    ["Refresh DNS and abort work still on blue", "Обновить DNS и прервать запросы в blue"],
    ["Refresh DNS, retire pooled sockets and finish earlier work", "Обновить DNS, вывести старые соединения из пула и завершить начатые запросы"]
  ],
  storage: [
    ["Reset the directory before writing the exports", "Очистить каталог перед записью выгрузок"],
    ["Keep unconfirmed files and allocate slots for new exports", "Сохранить неподтверждённые файлы и выделить места для новых"]
  ],
  writers: [
    ["Roll back the first transaction and retry the second", "Откатить первую транзакцию и повторить вторую"],
    ["Commit the first transaction and retry the second", "Зафиксировать первую транзакцию и повторить вторую"]
  ],
  profile: [
    ["Send every read to primary", "Направить всё чтение на основной узел"],
    ["Use the session’s write version to select a reader", "Выбирать узел по версии последней записи в сессии"]
  ],
  report: [
    ["Use timed successes and omit gaps from the report", "Взять успешные замеры и исключить пропуски из отчёта"],
    ["Use timed successes and count missing durations separately", "Взять успешные замеры и отдельно посчитать пропуски времени"]
  ],
  canary: [
    ["Suspend every further promotion", "Заморозить все дальнейшие выпуски"],
    ["Decide per version using client outcomes", "Принимать решение по каждой версии с учётом ошибок клиентов"]
  ],
  rollback: [
    ["Keep the legacy fields during rollback", "При откате оставить поля прежней версии"],
    ["Merge both formats and apply only the changed fields", "Объединить форматы и применить только изменённые поля"]
  ],
  storefront: [
    ["Route by shop and disable caching", "Разделить магазины и отключить кеш"],
    ["Route by shop and include the shop in the cache key", "Разделить магазины и включить магазин в ключ кеша"]
  ],
  blindspot: [
    ["Count every response and ignore missing windows", "Считать все ответы и пропускать пустые интервалы"],
    ["Count every response and alert on a sustained gap", "Считать все ответы и предупреждать о длительном пропуске"]
  ],
  digest: [
    ["Set a fixed path and append a summary on each run", "Задать полный путь и дописывать сводку при каждом запуске"],
    ["Set a fixed path and replace the shift’s summary on rerun", "Задать полный путь и заменять сводку смены при повторе"]
  ],
  flush: [
    ["Stage before acknowledgement and append every retry", "Сохранить перед подтверждением и дописывать каждый повтор"],
    ["Stage before acknowledgement and deduplicate retries", "Сохранить перед подтверждением и исключать дубли при повторе"]
  ],
  slowquery: [
    ["Index the exact lookup and return the first match", "Искать по индексу до первого точного совпадения"],
    ["Index the exact lookup and return every match", "Искать по индексу все точные совпадения"]
  ],
  regression: [
    ["Verify build 11, then move forward one build at a time", "Проверить сборку 11, затем идти с начала по одной версии"],
    ["Split the remaining interval and verify both neighbours", "Делить оставшийся интервал и проверить обе соседние версии"]
  ],
  artifact: [
    ["Pin the compiled file and promote to both environments", "Закрепить собранный файл и обновить оба окружения"],
    ["Pin the tested file and update production after smoke passes", "Закрепить проверенный файл и обновить прод после smoke-теста"]
  ],
  pipeline: [
    ["Run a short check set in parallel and cache by branch", "Запускать сокращённые проверки параллельно, кешировать по ветке"],
    ["Schedule by dependencies and key the cache by the lock file", "Распределять по зависимостям, использовать lock-файл как ключ кеша"]
  ],
  backup: [
    ["Merge the journal into the noon archive in place", "Объединить журнал с полуденной копией в исходном архиве"],
    ["Merge by operation ID into a separate restore directory", "Сверить по ID операций и восстановить в отдельный каталог"]
  ],
  zombies: [
    ["Collect every child and record successful exits", "Дождаться всех процессов и записать успешные завершения"],
    ["Collect every child and record every exit code", "Дождаться всех процессов и записать все коды выхода"]
  ],
  oom: [
    ["Track the first death and skip oversized jobs","Отследить первое падение и пропускать тяжёлые задания"],
    ["Track the first death and stream large jobs in parts","Отследить первое падение и обрабатывать задания частями"]
  ],
  readonly: [
    ["Recreate each volume with team access","Пересоздать тома с доступом для команды"],
    ["Use each write error to repair its layer and keep team access","Исправить причину каждой ошибки и сохранить доступ команды"]
  ],
  slo: [
    ["Allow two bad requests per client in every window","Выделить по две ошибки каждому клиенту в любом окне"],
    ["Count slow successes and failures against each client’s whole budget","Сравнить медленные ответы и ошибки с целым бюджетом каждого клиента"]
  ],
  tfplan: [
    ["Recreate storage at tier two, then check for drift","Пересоздать том во втором классе и проверить расхождения"],
    ["Follow the existing volume through its rename and recheck the plan","Сохранить том при смене адреса и проверить повторный план"]
  ],
  starvation: [
    ["Use a shared queue and drop overflow", "Объединить очереди и сбрасывать лишние задания"],
    ["Alternate queues while preserving pending work", "Чередовать очереди и сохранять ожидающие задания"]
  ],
  inference: [
    ["Remove all context and shorten the response", "Убрать весь контекст и сократить ответ"],
    ["Keep the relevant evidence and generate one complete response", "Сохранить нужные наблюдения и сформировать один полный ответ"]
  ],
  evals: [
    ["Suspend every release after the regression", "Остановить все выпуски после регрессии"],
    ["Decide per language using distinct examples", "Оценивать каждый язык по уникальным примерам"]
  ],
  copilot: [
    ["Allow diagnostics and disable all proposed changes", "Разрешить диагностику и запретить любые предложения изменений"],
    ["Check sources and send justified changes for human approval", "Сверить источники и передавать обоснованные правки на проверку человеку"]
  ],
  modelgate: [
    ["Compare languages separately and restart to roll back", "Сравнить языки отдельно и перезапустить сервис при откате"],
    ["Compare languages separately and replay pending requests on rollback", "Сравнить языки отдельно и повторить незавершённые запросы при откате"]
  ]
};

const SECOND_REPAIRS = {
  checkout: [
    ["Refresh the proxy’s upstream port", "Обновить порт приложения на прокси"],
    ["Send the host name expected by the application", "Передать имя хоста, которое ожидает приложение"]
  ],
  rates: [
    ["Make the region file readable to everyone", "Открыть файл региона для чтения всем"],
    ["Restore the region key and restrict access to the owner", "Вернуть ключ региона и оставить чтение владельцу"]
  ],
  stock: [
    ["Separate the listeners and retain the latest reservation", "Разнести сервисы по портам и хранить последнюю бронь"],
    ["Separate the listeners and retain every reservation", "Разнести сервисы по портам и хранить все брони"]
  ],
  space: [
    ["Reopen the active audit file", "Переоткрыть рабочий журнал"],
    ["Reopen the log and release the rotated file’s space", "Переоткрыть журнал и освободить место старой копии"]
  ],
  returns: [
    ["Restore the host name sent to the application", "Вернуть имя хоста в запросе к приложению"],
    ["Emit the rules once in the response headers", "Отправлять правила в заголовках ответа один раз"]
  ],
  delivery: [
    ["Remember only the latest shipment", "Запоминать только последнюю отправку"],
    ["Retain receipts for different orders between retries", "Хранить квитанции разных заказов между повторами"]
  ]
};
