"use strict";

// Keep every suggested command identical to the one in the English ticket.
(() => {
  if (typeof INCIDENTS === "undefined") return; // The reader reports a missing data.js.
  const cases = window.RU_CASES = {
    checkout: {
      title: "Оформление заказа — 502",
      impact: "Покупатели не могут оформить заказ. Прокси возвращает 502 Bad Gateway.",
      goal: "Восстановите оформление заказов. Проверка создаст и прочитает пять заказов через порт 8080, затем заново запустит оба сервиса с сохранёнными настройками.",
      probe: INCIDENTS.checkout.probe,
      hints: [
        "Какой сервис ответил покупателю? Как отдельно проверить, работает ли сервис orders?",
        "Найдите один и тот же запрос в журналах прокси и приложения. Удалось ли прокси подключиться к приложению?",
        "Сверьте вывод sockets с обоими файлами .conf. Проверьте порт назначения и имя хоста в запросе. Измените один параметр и выполните reload proxy."
      ],
      review: "Соединение отклонили сразу или приложение приняло его и закрыло? Как вы исключили другую причину? Почему исправный прокси всё же может вернуть ошибку при оформлении заказа?"
    },
    rates: {
      title: "Расчёт доставки — 503",
      impact: "Покупатели из региона north не видят стоимость доставки. Сервис rates по-прежнему отвечает на проверку доступности.",
      goal: "Восстановите расчёт доставки для региона north на порту 8080. Сохраните исходный процесс и настройки. Файл региона должен читать только владелец.",
      probe: INCIDENTS.rates.probe,
      hints: [
        "Нужны ли для проверки доступности те же данные, что и для расчёта доставки?",
        "Найдите ошибку в rates.log. Файл отсутствует, недоступен для чтения или содержит неверные данные?",
        "Сравните вывод id, procs и ls -l zone.ini. Дайте сервису только нужные права. Он читает файл при каждом запросе."
      ],
      review: "При проверке доступности сервис не читает данные региона. Какая запись в журнале помогла отличить проблему с доступом от ошибки в данных? Чем опасно разрешить чтение всем пользователям системы?"
    },
    stock: {
      title: "Нет связи со складом",
      impact: "Сотрудники склада не могут зарезервировать товар. Сбой подключения происходит ещё до ответа HTTP.",
      goal: "Восстановите резервирование на порту 8080 без правок на стороне клиента. Оставьте один процесс stock и один слушающий сокет. Сохраните настройки.",
      probe: INCIDENTS.stock.probe,
      hints: [
        "Клиент получил ошибку HTTP или сбой произошёл до того, как сервис смог обработать запрос?",
        "Сравните адрес, к которому обращается клиент, с выводом sockets и журналом сервиса. На каком адресе процесс ждёт подключений?",
        "Прочитайте stock.conf. Примените изменения командой reload stock. Снова выполните sockets и проверьте в том числе старый адрес."
      ],
      review: "Сервис может исправно работать на адресе, которым клиент не пользуется. Какие данные ядра показывают, что на старом адресе больше никто не принимает подключения? Почему одного тайм-аута HTTP недостаточно?"
    },
    space: {
      title: "Диск полон после очистки",
      impact: "Экспорт приостановлен. Старый журнал аудита удалили, но в /work по-прежнему не хватает места.",
      goal: "В /work нужно не меньше 110 МиБ свободного места. Сохраните процесс space и убедитесь, что каждый новый экспорт попадает в audit.log.",
      probe: INCIDENTS.space.probe,
      hints: [
        "Какие два способа измерить занятое место должны дать близкие результаты после очистки? Сравнивайте одну и ту же файловую систему.",
        "Сравните вывод du -sh /work и df -h /work. Команда files покажет, что процесс использует помимо файлов, видимых в каталоге.",
        "Найдите дескриптор, через который процесс пишет журнал. По сигналу SIGHUP сервис space заново открывает файл журнала. Проверьте свободное место и следующую запись."
      ],
      review: "Пока процесс держит удалённый файл открытым, его блоки остаются заняты. Как вы связали файл с конкретным процессом? В каком случае место освободится, но новые записи так и не появятся в журнале?"
    },
    events: {
      title: "Растёт число открытых файлов",
      impact: "Сборщик по-прежнему получает данные сканирования. По мере роста числа открытых файлов он перестаёт проходить проверку готовности.",
      goal: "Между пакетами событий у исходного процесса должно быть меньше 20 открытых дескрипторов. Каждое новое событие должно попадать в journal.ndjson.",
      probe: INCIDENTS.events.probe,
      hints: [
        "Как выяснить, выросла ли нагрузка или ресурсы остаются занятыми после завершения работы?",
        "Сравните вывод files для процесса events после нескольких запросов. Повторяется ли один и тот же путь? Отдельно проверьте журнал.",
        "Прочитайте events.conf. Уменьшите пул дескрипторов, оставьте запись включённой и выполните reload events. Перед новым замером отправьте пакет событий."
      ],
      review: "Число дескрипторов могло снизиться из-за того, что сборщик перестал писать события. Как убедиться, что рост прекратился и все события по-прежнему доходят? Как долго вы следили бы за этим в рабочей системе?"
    },
    returns: {
      title: "Сбой возврата — 502",
      impact: "При оформлении возврата поддержка получает 502 Bad Gateway. Операторам нужно знать, безопасно ли повторить запрос.",
      goal: "Создайте пять заявок на возврат через порт 8080 и прочитайте их. Сохраните поведение API сервиса orders и проверьте запуск с сохранёнными настройками.",
      probe: INCIDENTS.returns.probe,
      hints: [
        "Могло ли приложение выполнить запрос, даже если клиент получил ошибку?",
        "Сравните orders.log и proxy.log для одного запроса POST. Какой статус вернул каждый сервис? Перед повтором проверьте, появился ли заказ.",
        "Сравните размер заголовков ответа из proxy.log со значением header_budget в proxy.conf. Выберите достаточный размер в пределах 1–4096 байт и выполните reload proxy."
      ],
      review: "Сервис orders принял возврат. Прокси отклонил заголовки ответа из-за длинного списка правил возврата. Что помогло исключить сбой соединения? Как избежать повторного возврата, если результат первого запроса неизвестен?"
    },
    delivery: {
      title: "Заказ отправлен дважды",
      impact: "Курьер не получил ответ и повторил запрос на отправку. На складе напечатали две этикетки для одного заказа.",
      goal: "На каждый ID заказа должна приходиться одна отправка, даже если меняется ID попытки. Два заказа одного товара должны уйти отдельно. Проверьте это и после перезапуска.",
      probe: INCIDENTS.delivery.probe,
      hints: [
        "Сколько запросов получит сервис с учётом повторной попытки? А сколько поручений должен получить склад?",
        "Сравните id, attempt и sku в dispatch.ndjson. Что сохраняется при повторе, но меняется для другого заказа того же товара?",
        "Выполните http POST 8080/delivery '{\"id\":\"a1\",\"attempt\":\"r1\",\"sku\":\"tea\"}'. Измените attempt, затем и id, и attempt. Сравните dispatch.ndjson до и после правки delivery.conf и команды reload delivery."
      ],
      review: "Сервис считал каждую попытку новой отправкой. Даже по успешному ответу нельзя узнать, сколько этикеток напечатали. Какая пара заказов покажет ошибку при группировке по SKU? Что нужно сохранять при перезапуске, чтобы не отправлять старые заказы повторно?"
    },
    uploads: {
      title: "Загрузка файла — 413",
      impact: "Небольшие таможенные декларации проходят. Перевозчик отклоняет файл из примера, хотя тот укладывается в заявленный лимит.",
      goal: "Принимайте и выдавайте по запросу JSON размером до 1024 байт включительно. Для больших запросов возвращайте 413 без записи. Сохраните этот порог при перезапуске.",
      probe: INCIDENTS.uploads.probe,
      hints: [
        "Чем самая маленькая принятая декларация отличается от отклонённой?",
        "Выполните http POST 8080/uploads '{\"id\":\"small\"}'. Сверьте вывод wc -c sample.json с uploads.log. Считайте все отправленные байты, включая имена полей JSON.",
        "Сравните max_body в uploads.conf с условиями перевозчика. Внесите правку и выполните reload uploads. Проверьте размеры по обе стороны от лимита."
      ],
      review: "Лимит сервиса был ниже заявленного. Что осталось бы без проверки, если бы вы просто увеличили лимит до размера примера? Сравните отклонённый запрос со слишком большим ответом в задании про возвраты."
    },
    queue: {
      title: "Очередь печати — 503",
      impact: "В очереди принтера этикеток осталось старое задание. Проверка доступности проходит, но добавить новые задания не удаётся.",
      goal: "Восстановите приём заданий на порту 8080. Сохраните spool/pending.json и исходный процесс. Только владелец должен иметь доступ к каталогу spool и его содержимому.",
      probe: INCIDENTS.queue.probe,
      hints: [
        "Какая операция нужна при добавлении задания, но не требуется при чтении старого?",
        "Сравните записи в queue.log с выводом df -h /work. Может ли процесс создать файл в каталоге, где лежит старое задание?",
        "Сравните вывод id, ls -ld spool и ls -l spool. Проверьте права на каталог у владельца и остальных пользователей. Отправьте задание с новым ID без перезапуска сервиса."
      ],
      review: "Процесс мог прочитать старое задание, но не мог создавать файлы в каталоге. Какие права нужны на сам каталог? Почему опасно открыть доступ всем, а изменить права только на файл задания недостаточно?"
    },
    prices: {
      title: "На витрине старая цена",
      impact: "В каталоге цену чая изменили с 400 до 450 центов. Витрина всё ещё показывает 400, хотя запрос вернул HTTP 200.",
      goal: "Покажите новую цену при первом же чтении после изменения. При повторном чтении без изменений берите цену из кеша. Проверьте оба условия после перезапуска.",
      probe: INCIDENTS.prices.probe,
      hints: [
        "Найдите успешную запись и успешное чтение с разными ценами одного товара.",
        "Выполните http 8080/prices/tea, затем http POST 8080/prices '{\"id\":\"tea\",\"cents\":520}' и снова запросите цену чая. Сверьте последний ответ с prices.log. Откуда взята цена?",
        "Изучите настройки кеша в prices.conf. После reload prices запросите цену перед следующим изменением. Прочитайте её ещё дважды и проследите за cache_hits в ответе на http 8080/prices."
      ],
      review: "Цена в каталоге обновилась, а в кеше осталось старое значение. Почему сразу после reload цена может выглядеть верной? Какие запросы покажут устаревшие данные? Как убедиться, что кеш по-прежнему работает?"
    }
  };

  // Match whole labels and measurements from lab/audit.py. Keep raw HTTP
  // values, numbers and paths intact, including in imported reports.
  const labels = {
    "Customer request": "Запрос клиента",
    "Service path": "Путь запроса",
    "Saved route": "Сохранённый маршрут",
    "Order integrity": "Целостность заказов",
    "Cold start": "Холодный запуск",
    "Region policy": "Настройки региона",
    "Service continuity": "Работа исходного процесса",
    "Write and read": "Запись и чтение",
    "Single listener": "Один слушающий сокет",
    "Saved endpoint": "Сохранённый адрес",
    "Export headroom": "Место для экспорта",
    "Live audit trail": "Записи в журнале аудита",
    "Collector pressure": "Нагрузка на сборщик",
    "Event delivery": "Доставка событий",
    "Descriptor trend": "Динамика числа дескрипторов",
    "Collector continuity": "Работа сборщика",
    "Customer delivery": "Отправка заказа",
    "Independent orders": "Разные заказы",
    "Original receipts": "Исходные квитанции",
    "Customer upload": "Загрузка файла",
    "Smaller forms": "Небольшие декларации",
    "Oversized forms": "Превышение лимита",
    "Print jobs": "Задания на печать",
    "Spool access": "Доступ к очереди",
    "Earlier job": "Старое задание",
    "Storefront price": "Цена на витрине",
    "Repeat read": "Повторное чтение",
    "Another product": "Другой товар",
    "Saved settings": "Сохранённые настройки",

    "Requirement unmet. Reveal diagnostics for details.": "Условие не выполнено. Подробности есть в диагностике.",
    "Route matches the service": "Маршрут ведёт к нужному сервису",
    "Saved settings cannot restore the required route on a fresh start": "При перезапуске с этими настройками маршрут не восстановится",
    "New order read through a fresh proxy and directly from a fresh application": "После перезапуска новый заказ удалось прочитать через прокси и напрямую",
    "New write or read failed with the saved settings": "С сохранёнными настройками не прошла запись или чтение",
    "Original north settings, owner-only read or read/write required": "Исходные настройки north. Только владелец может читать файл и при необходимости менять его",
    "Original process must serve requests": "Запросы должен обслуживать исходный процесс",
    "Original process must serve requests on :8080": "Исходный процесс должен принимать запросы на порту 8080",
    "Saved settings cannot restore :8080 on a fresh start": "После перезапуска с этими настройками порт 8080 будет недоступен",
    "Client contract · :8080": "Клиент подключается к порту 8080",
    "A fresh stock process created and read back a new reservation": "Новый процесс stock создал и прочитал новую бронь",
    "New exports need a continuous visible audit trail": "Каждый новый экспорт должен оставлять запись в доступном журнале",
    "Original export process must serve requests": "Запросы должен обслуживать исходный процесс экспорта",
    "Original collector ready with bounded retention and writes enabled": "Исходный сборщик должен быть готов к работе, запись включена, число дескрипторов ограничено",
    "Both receipts must match their first submission": "Обе квитанции должны соответствовать первым запросам по своим заказам",
    "Read back 128 and 1023 byte forms": "Чтение сохранённых деклараций размером 128 и 1023 байта",
    "Only the owner may list, traverse and write to the spool": "Только владелец может открывать каталог, просматривать список файлов и записывать данные",
    "Original private print job required": "Исходное задание должно сохраниться и быть доступно только владельцу",
    "Cache hit on the unchanged price": "Неизменённая цена получена из кеша",
    "No matching cache hit": "Кеш не вернул нужную цену",
    "Fresh product must reflect its own price change": "Для нового товара тоже должна отображаться обновлённая цена",
    "Valid settings for :8080 required": "В настройках должен быть указан порт 8080"
  };
  const measurements = [
    [/^GET (\/(?:orders|stock|rates)) via :8080 · (\w+)$/, "GET $1 через порт 8080 · $2"],
    [/^Direct read · (\w+) · both original listeners required$/, "Чтение напрямую · $1 · нужны оба исходных слушающих сокета"],
    [/^(\d+\/\d+) complete · POST (\/\w+) returned (\w+)$/, "Завершено $1 · POST $2 вернул $3"],
    [/^(\d+\/\d+) complete · read-back on :(\d+) returned (\w+)$/, "Завершено $1 · чтение через порт $2 вернуло $3"],
    [/^(\d+\/\d+) created and read back with distinct payloads$/, "Записано и прочитано $1 · данные в каждом запросе разные"],
    [/^(\d+) TCP listener\(s\) · client endpoint absent$/, "Слушающих TCP-сокетов — $1 · на нужном порту нет сервиса"],
    [/^Kernel TCP listeners: (\[[\d, ]*\])$/, "Слушающие TCP-порты по данным ядра · $1"],
    [/^(\d+) MiB available · need (\d+) MiB$/, "Свободно $1 МиБ · нужно $2 МиБ"],
    [/^(\d+\/\d+) new ids in audit\.log · (\d+) MiB unlinked$/, "Новые ID в audit.log · $1 · удалённые файлы занимают $2 МиБ"],
    [/^(-?\d+) open descriptors · GET \/events · (\w+)$/, "Открытых дескрипторов — $1 · GET /events · $2"],
    [/^After batches of ten · (\[[-\d, ]*\])$/, "После пакетов по десять событий · $1"],
    [/^(\d+\/\d+) new ids in journal\.ndjson$/, "Новые ID в journal.ndjson · $1"],
    [/^(\d+) committed before response (\w+)$/, "До ответа $2 записано событий — $1"],
    [/^No regular (journal\.ndjson|audit\.log)$/, "Нужен обычный файл $1"],
    [/^New id missing from (journal\.ndjson|audit\.log)$/, "В $1 нет нового ID"],
    [/^Cannot read (journal\.ndjson|audit\.log)$/, "Не удаётся прочитать $1"],
    [/^(\d+) shipments? for one order · retry HTTP (\w+)$/, "Отправок на один заказ — $1 · повторный запрос вернул HTTP $2"],
    [/^Second order for the same SKU · HTTP (\w+) · retry (\w+)$/, "Второй заказ того же товара · HTTP $1 · повторный запрос вернул $2"],
    [/^1024 bytes · HTTP (\w+) · POST \/uploads$/, "1024 байта · HTTP $1 · POST /uploads"],
    [/^1025 and 2048 bytes · HTTP (\w+) and (\w+) · neither may be stored$/, "1025 и 2048 байт · HTTP $1 и $2 · обе декларации нужно отклонить без записи"],
    [/^(\d+\/\d+) jobs queued · HTTP (\w+) · POST \/queue$/, "Заданий в очереди — $1 · HTTP $2 · POST /queue"],
    [/^HTTP (\w+) · 400 cents · expected 450 · first read after update$/, "HTTP $1 · 400 центов вместо 450 · первое чтение после изменения"],
    [/^HTTP (\w+) · current price · first read after update$/, "HTTP $1 · актуальная цена · первое чтение после изменения"],
    [/^HTTP (\w+) · price mismatch · first read after update$/, "HTTP $1 · цена не совпадает · первое чтение после изменения"],
    [/^Fresh (delivery|uploads|prices) process passed the same checks with new requests$/, "Новый процесс $1 прошёл те же проверки на новых запросах"]
  ];

  function evidence(text) {
    if (Object.hasOwn(labels, text)) return labels[text];
    for (const [pattern, translation] of measurements) {
      if (pattern.test(text)) return text.replace(pattern, translation);
    }
    return text;
  }

  window.ruEvidence = text => {
    const cold = text.match(/^([A-Za-z ]+) with saved settings · (.+)$/);
    if (cold && Object.hasOwn(labels, cold[1])) {
      return labels[cold[1]] + " с сохранёнными настройками · " + evidence(cold[2]);
    }
    return evidence(text);
  };

  const activity = {
    "Note added": "Заметка добавлена",
    "Check unavailable": "Проверка недоступна",
    "Opened the debrief": "Открыт разбор"
  };
  for (const [key, ticket] of Object.entries(cases)) activity[INCIDENTS[key].title] = ticket.title;

  // A timeline verdict adds optional summaries to the first public measurement.
  // Translate only known forms. Raw probes and free-form notes are not UI labels.
  window.ruEvent = text => {
    if (Object.hasOwn(activity, text)) return activity[text];
    const clue = text.match(/^Opened clue ([1-3]) of 3$/);
    if (clue) return "Открыта подсказка " + clue[1] + " из 3";
    const edit = text.match(/^Saved (zone\.ini|[a-z]+\.conf)$/);
    if (edit) return "Сохранён файл " + edit[1];
    const reload = text.match(/^([a-z]+) · (accepted|rejected)$/);
    if (reload) return reload[1] + (reload[2] === "accepted" ? " · настройки приняты" : " · настройки отклонены");
    const result = text.match(/^(.+?)(?: · (\d+\/\d+) (orders verified|transactions verified|events delivered)| · (Event delivery incomplete))?(?: · Cold start (passed|failed))?$/);
    if (!result) return text;
    const [, first, count, metric, incomplete, cold] = result;
    let translated = evidence(first);
    if (translated === first) return text;
    if (metric === "orders verified") translated += " · проверено заказов " + count;
    if (metric === "transactions verified") translated += " · проверено операций " + count;
    if (metric === "events delivered") translated += " · доставлено событий " + count;
    if (incomplete) translated += " · часть событий не дошла";
    if (cold) translated += cold === "passed" ? " · холодный запуск прошёл" : " · холодный запуск не прошёл";
    return translated;
  };
})();
