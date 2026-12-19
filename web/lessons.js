"use strict";

// Each step names the command, a visible observation and an optional question.
// Keep both checkout draws on the same path. The services supply the evidence.
window.LESSONS = {
  ...MATERIALS.LESSONS,
  checkout: [
    {
      command: INCIDENTS.checkout.probe,
      en: [
        "Reproduce the failed request",
        "Ask for orders through the same port shoppers use. Read the HTTP status on the first line and the message below it.",
        "An HTTP response means something answered. Does that tell you whether the orders service saw this request?"
      ],
      ru: [
        "Повторите запрос покупателя",
        "Запросите заказы через тот же порт, что и магазин. В первой строке найдите код HTTP, ниже прочитайте сообщение.",
        "Раз пришёл ответ HTTP, кто-то принял запрос. Можно ли по этому ответу понять, дошёл ли запрос до сервиса заказов?"
      ]
    },
    {
      command: "http 8080/health",
      en: [
        "Identify the responder",
        "Keep the port and change the path. Compare the two status codes and read the service name in the health response.",
        "Draw the path from the shopper through the proxy to orders. How far along that path did the health request have to travel?"
      ],
      ru: [
        "Узнайте, кто отвечает",
        "Оставьте порт прежним и измените путь. Сравните коды двух ответов. Найдите имя сервиса в ответе на запрос /health.",
        "Представьте путь от покупателя через прокси к сервису заказов. Какую часть этого пути проверяет /health?"
      ]
    },
    {
      command: "logs",
      en: [
        "Trace one request",
        "Find the latest GET /orders in proxy.log. Read the nearby error and look for activity at the same time in orders.log.",
        "Was the connection refused, or did the service accept it and hang up? Which explanation fits the timing and wording in both logs?"
      ],
      ru: [
        "Проследите путь запроса",
        "Найдите последний GET /orders в proxy.log. Прочитайте ошибку рядом и посмотрите, что записано за ту же секунду в orders.log.",
        "В одном случае соединение отклоняют, в другом его принимают и закрывают. Какая версия согласуется со временем и текстом записей в обоих журналах?"
      ]
    },
    {
      command: "head -n 3 proxy.conf orders.conf",
      en: [
        "Compare both configurations",
        "Read each file under its heading. Compare the proxy destination (upstream) with the orders port (listen), then compare the host names.",
        "Which difference could explain the exact error in the log? Use sockets to compare the saved ports with the ones actually listening."
      ],
      ru: [
        "Сопоставьте настройки сервисов",
        "Сравните порт назначения прокси (upstream) с портом сервиса заказов (listen). Затем сравните значения host в обоих файлах.",
        "Какое расхождение объясняет именно вашу ошибку в журнале? Команда sockets покажет, какие порты на самом деле принимают соединения."
      ]
    }
  ],

  rates: [
    {
      command: INCIDENTS.rates.probe,
      en: [
        "Request a shipping quote",
        "Read the HTTP status and the error message together. Which part of the quote does the response mention?",
        "A customer needs a quote for a particular region. What information would the service need to look up for that request?"
      ],
      ru: [
        "Запросите стоимость доставки",
        "Прочитайте код HTTP и сообщение об ошибке. Какая часть расчёта упомянута в ответе?",
        "Покупателю нужна цена доставки в конкретный регион. Какие данные должен получить сервис, чтобы рассчитать эту цену?"
      ]
    },
    {
      command: "http 8080/health",
      en: [
        "Check the service separately",
        "Compare this status with the quote response. Find the service name and check whether the reply includes any regional data.",
        "Could a running process answer a health request even if it could no longer load the data for a quote?"
      ],
      ru: [
        "Проверьте доступность сервиса",
        "Сравните код с ответом на запрос цены. Найдите имя сервиса и посмотрите, есть ли здесь данные о регионе.",
        "Может ли работающий процесс ответить на запрос /health, если ему недоступны данные для расчёта стоимости?"
      ]
    },
    {
      command: "logs",
      en: [
        "Read the service error",
        "Find GET /rates in rates.log. Look nearby for the file name and the reason the service could not load the region.",
        "A missing file, a failed read and an invalid entry require different fixes. Which possibilities can you rule out from the message?"
      ],
      ru: [
        "Прочитайте ошибку сервиса",
        "Найдите GET /rates в rates.log. В соседних строках поищите имя файла и причину, по которой сервис не смог получить данные региона.",
        "Файл мог исчезнуть, чтение могло завершиться ошибкой или данные могли оказаться неверными. Какие версии исключает сообщение?"
      ]
    },
    {
      command: "ls -ln zone.ini",
      en: [
        "Check who can read",
        "Read the permissions at the left. After the file type, the first three characters describe the owner. The third column is the owner’s ID.",
        "Use procs to compare the rates worker’s UID with the file owner. Which three permission characters apply to that worker? Where would r appear?"
      ],
      ru: [
        "Проверьте права на чтение",
        "Слева видны тип файла и права. Первые три символа после типа задают права владельца. В третьем столбце указан его номер.",
        "Сравните UID процесса rates в выводе procs с номером владельца файла. Какая тройка прав действует для процесса? Где в ней стояла бы буква r?"
      ]
    }
  ],

  stock: [
    {
      command: INCIDENTS.stock.probe,
      en: [
        "Try the warehouse request",
        "Look for a line starting with HTTP. If there is no status, read the connection error and note the port in the command you ran.",
        "An HTTP error means a web server answered. What would have to happen before the client could receive even a 404?"
      ],
      ru: [
        "Повторите запрос склада",
        "Поищите строку, которая начинается с HTTP. Если кода нет, прочитайте ошибку соединения и запомните порт из команды.",
        "Ошибка HTTP означает, что веб-сервер ответил. Что должно произойти, прежде чем клиент сможет получить хотя бы 404?"
      ]
    },
    {
      command: "logs",
      en: [
        "Find the startup record",
        "Find the latest listening line in stock.log. Note the address and the number following pid=. That number identifies the process.",
        "This log describes a moment in the past. How could you check whether the process still accepts connections at that address?"
      ],
      ru: [
        "Найдите запись о запуске",
        "Найдите последнюю строку с listening в stock.log. Запишите адрес и число после pid=. Это номер процесса.",
        "Журнал показывает состояние на момент запуска. Как проверить, принимает ли процесс соединения по этому адресу сейчас?"
      ]
    },
    {
      command: "sockets",
      en: [
        "Locate the live listener",
        "Match the PID from the log to a row in the socket table. Compare the port after the last colon with the port in the client request.",
        "Which address does the operating system say is listening? What would you expect to see here if the worker had stopped altogether?"
      ],
      ru: [
        "Проверьте открытые порты",
        "Найдите в таблице PID из журнала. Сравните порт после последнего двоеточия с портом, к которому обращался клиент.",
        "По какому адресу процесс принимает соединения сейчас? Как изменилась бы таблица, если бы процесс совсем остановился?"
      ]
    },
    {
      command: "cat stock.conf neighbor.conf",
      en: [
        "Check the saved address",
        "Compare both listen values with the live ports. Which process, if any, owns the port the warehouse uses?",
        "Where will the neighbour listen after reload? Predict both rows. Will earlier reservations still be readable after a second write?"
      ],
      ru: [
        "Сверьте сохранённые настройки",
        "Сравните оба значения listen с таблицей сокетов. Какой процесс занимает порт склада? Свободен ли он?",
        "Какие две строки должна показать команда sockets после правки? Удастся ли прочитать первую бронь после записи второй?"
      ]
    }
  ],

  space: [
    {
      command: INCIDENTS.space.probe,
      en: [
        "Measure the shortfall",
        "Find the /work row. Used shows allocated space and Avail shows what the next export can use. Compare Avail with the target.",
        "How much more space does the export need? Keep the Used value too. You will compare it with a different measurement."
      ],
      ru: [
        "Оцените нехватку места",
        "Найдите строку /work. Used показывает занятое место, Avail — доступное для новой выгрузки. Сравните Avail с целью.",
        "Сколько места не хватает для выгрузки? Запишите и значение Used. Его предстоит сравнить с другим измерением."
      ]
    },
    {
      command: "du -sh /work",
      en: [
        "Measure visible file usage",
        "This adds up files reachable by name under /work. Compare the total with Used from df for the same filesystem.",
        "Could rounding explain the gap? What might keep space allocated even if a directory scan can no longer find the file?"
      ],
      ru: [
        "Измерьте объём файлов",
        "Команда считает объём файлов, доступных по имени в /work. Сравните итог со столбцом Used из df для той же файловой системы.",
        "Может ли округление объяснить разницу? Из-за чего место может оставаться занятым, даже если при обходе каталога файл уже не найти?"
      ]
    },
    {
      command: "files",
      en: [
        "Find the open files",
        "Read TARGET for the biggest audit file. Compare its size to the gap between df and du. Is the log still visible by name?",
        "A file descriptor (FD) is a process’s open reference to a file. Does the path in TARGET still correspond to a name you can list in /work?"
      ],
      ru: [
        "Изучите открытые файлы",
        "Найдите самый большой журнал и запишите его PID. Сравните размер с разницей между df и du. Видно ли имя файла в каталоге?",
        "Дескриптор (FD) — номер открытого файла внутри процесса. Удаётся ли найти путь из TARGET среди имён в /work?"
      ]
    },
    {
      command: "procs",
      en: [
        "Identify the writer",
        "Find that PID in the first column and read its command. Which service is responsible for writing the audit trail?",
        "Consider what should happen to the next audit entry. How could you tell that both free space and logging recovered while this PID stayed alive?"
      ],
      ru: [
        "Определите, кто пишет журнал",
        "Найдите этот PID в первом столбце и прочитайте команду запуска. Какой сервис отвечает за записи о выгрузках?",
        "Куда должна попасть следующая запись? Как доказать, что место освободилось, журнал снова пополняется и процесс с этим PID продолжает работать?"
      ]
    }
  ],

  events: [
    {
      command: INCIDENTS.events.probe,
      en: [
        "Measure the open files",
        "Compare open_fds (open files and sockets) with retained_kib (memory in buffers). Which value exceeds its limit?",
        "Run the request again after a few seconds. Does the count grow or level off? Even a steady count can exceed the target."
      ],
      ru: [
        "Измерьте число дескрипторов",
        "Сравните open_fds (открытые файлы и сокеты) и retained_kib (память буферов) с их пределами. Какое значение вышло за границу?",
        "Повторите запрос через несколько секунд. Число растёт или держится на месте? Даже постоянное значение может превышать предел."
      ]
    },
    {
      command: "files",
      en: [
        "Group descriptors by destination",
        "Look for a PID with many rows. Compare the FD numbers and TARGET paths to see how many different files it uses.",
        "If the service handled many separate files, what would you see in TARGET? What would different FDs pointing to one path suggest?"
      ],
      ru: [
        "Сравните пути к файлам",
        "Поищите PID, который встречается много раз. Сравните номера FD и пути в TARGET. Сколько разных файлов использует процесс?",
        "Что было бы видно в TARGET, если бы сервис работал со множеством разных файлов? А что означают разные номера FD рядом с одним путём?"
      ]
    },
    {
      command: "tail journal.ndjson",
      en: [
        "Check recent deliveries",
        "Each line records an event ID. Wait a few seconds and repeat the command. Watch the last ID for signs that writing continues.",
        "The collector also writes background ticks. What would a lower descriptor count prove if those new entries stopped appearing?"
      ],
      ru: [
        "Проверьте поступление событий",
        "В каждой строке есть идентификатор события. Через несколько секунд повторите команду. Изменился ли последний идентификатор?",
        "Сборщик пишет и фоновые события tick. Что будет означать снижение числа дескрипторов, если новые записи при этом перестанут появляться?"
      ]
    },
    {
      command: "cat events.conf",
      en: [
        "Compare the collector settings",
        "Compare pool_size with buffer_pages. Which sets a file limit and which sets a memory limit? Check that writing stays enabled.",
        "The total includes sockets and other files as well as journal descriptors. How much room do those leave for the pool?"
      ],
      ru: [
        "Сравните настройки сборщика",
        "Сравните pool_size и buffer_pages. Что ограничивает число открытых файлов, а что — память? Проверьте, включена ли запись.",
        "В общий счёт входят сокеты и другие файлы помимо журнала. Сколько дескрипторов остаётся для пула с учётом этого расхода?"
      ]
    }
  ],
  returns: [
    {
      command: INCIDENTS.returns.probe,
      en: [
        "Test a read first",
        "GET asks the service how many returns it has. Note the status and the message before you try to create a return.",
        "A 502 tells you what the proxy sent back. Can you tell from this message whether it reached the orders service?"
      ],
      ru: [
        "Начните с чтения",
        "Запрос GET проверяет число возвратов. Запомните код и сообщение, чтобы сравнить их с ответом на создание возврата.",
        "Код 502 пришёл от прокси. Можно ли по сообщению понять, удалось ли прокси связаться с сервисом заказов?"
      ]
    },
    {
      command: `http POST 8080/orders '{"id":"return-7"}'`,
      en: [
        "Submit one test return",
        "POST asks the service to save a return. Send it once. Compare the status with GET and keep the ID for a later lookup.",
        "Suppose the service saved the return and the reply got lost. What could happen if an agent submitted the form again?"
      ],
      ru: [
        "Создайте тестовый возврат",
        "POST просит сервис сохранить возврат. Отправьте запрос один раз. Сравните код с ответом на GET и запомните id для проверки.",
        "Допустим, сервис сохранил возврат, но ответ потерялся. Что может случиться, если оператор снова отправит форму?"
      ]
    },
    {
      command: "logs",
      en: [
        "Follow the reply",
        "Find the latest POST /orders in orders.log and proxy.log. Compare the two status codes and read the proxy’s explanation.",
        "In proxy.log, upstream_status is the code the proxy received. At what point on the way back to the support agent could the code have changed?"
      ],
      ru: [
        "Проследите путь ответа",
        "Найдите последний POST /orders в orders.log и proxy.log. Сравните коды и прочитайте пояснение прокси.",
        "Поле upstream_status показывает, какой код получил сам прокси. На каком участке пути мог измениться код, который увидел оператор?"
      ]
    },
    {
      command: "cat proxy.conf",
      en: [
        "Match the byte counts",
        "Response headers carry information about a reply. Match the size and limit in the log to the settings in this file.",
        "Which number describes what came back from orders? Which describes what the proxy allows? How could you check for return-7 before retrying?"
      ],
      ru: [
        "Сопоставьте размеры",
        "В заголовках передаются сведения об ответе. Сопоставьте размер и ограничение из журнала с настройками в файле.",
        "Какое число описывает ответ сервиса заказов, а какое задаёт предел для прокси? Как проверить наличие return-7 до повторной отправки?"
      ]
    }
  ],
  delivery: [
    {
      command: INCIDENTS.delivery.probe,
      en: [
        "Read the warehouse instructions",
        "Each line tells the warehouse to ship a parcel. Compare id, attempt and sku across the lines for the reported order.",
        "A courier might lose a reply after a label prints. Which fields would the courier keep when sending the request again?"
      ],
      ru: [
        "Изучите задания склада",
        "Каждая строка даёт складу команду отправить посылку. Сравните поля id, attempt и sku в строках одного заказа.",
        "Курьер мог потерять ответ уже после печати этикетки. Какие поля останутся прежними, если он повторит запрос?"
      ]
    },
    {
      command: `http POST 8080/delivery '{"id":"box-7","attempt":"g1","sku":"tea"}'`,
      en: [
        "Place a separate order",
        "Order the same product for a new parcel. Note the HTTP code and the attempt in the receipt so you can recognise it later.",
        "A 201 means the service created a record. If two people order tea, how many parcels should the warehouse send?"
      ],
      ru: [
        "Оформите отдельный заказ",
        "Закажите тот же товар для новой посылки. Запомните код HTTP и значение attempt в ответе, чтобы узнать эту квитанцию при повторе.",
        "Код 201 означает, что сервис создал запись. Если чай заказали два разных покупателя, сколько посылок должен отправить склад?"
      ]
    },
    {
      command: `http POST 8080/delivery '{"id":"box-7","attempt":"g2","sku":"tea"}'`,
      en: [
        "Simulate a retry",
        "Only attempt changes. Compare the status and the returned attempt with the first receipt. Did you get the original receipt back?",
        "Both 200 and 201 count as success. What could you count outside the HTTP responses to see whether another label will print?"
      ],
      ru: [
        "Повторите запрос курьера",
        "Изменилось только поле attempt. Сравните код и значение attempt в ответе с первой квитанцией. Вернулась ли та же квитанция?",
        "И 200, и 201 означают успех. Где ещё можно проверить, получит ли склад второе задание на отправку?"
      ]
    },
    {
      command: "cat delivery.conf dispatch.ndjson",
      en: [
        "Count the shipments",
        "Count the lines for box-7. Compare dedupe_by with the fields in both attempts. Does retention keep earlier receipts?",
        "Try the previous request again without changing any field. Did the warehouse receive it twice? Compare this with a new attempt on the same order."
      ],
      ru: [
        "Посчитайте отправления",
        "Сосчитайте строки с box-7. Сверьте ключ dedupe_by с полями обеих попыток. Остаются ли прошлые квитанции при этом значении retention?",
        "Повторите прошлый запрос без изменений. Пришло ли на склад второе задание? Сравните с новой попыткой для того же заказа."
      ]
    }
  ],
  uploads: [
    {
      command: INCIDENTS.uploads.probe,
      en: [
        "Send the attached form",
        "The shell reads sample.json and sends its contents to the carrier. Read the status and the reason in the response.",
        "413 means a size rejection. A 504 can reflect a simulated transfer stall. How many bytes reached the server in each case?"
      ],
      ru: [
        "Отправьте образец декларации",
        "Оболочка читает sample.json и передаёт содержимое перевозчику. Посмотрите код и причину отказа в ответе.",
        "Код 413 означает отказ по размеру. При 504 передача могла прерваться в модели сети. Сколько байтов получил сервер в каждом случае?"
      ]
    },
    {
      command: "wc -c sample.json",
      en: [
        "Measure the form",
        "The first number is the file size in bytes. Compare it with the largest body the carrier promises to accept.",
        "The braces, quotes and field names all take up space. If the total equals the published limit, what should the server do?"
      ],
      ru: [
        "Узнайте размер файла",
        "Первое число показывает размер файла в байтах. Сравните его с максимальным размером тела запроса по условиям перевозчика.",
        "Скобки, кавычки и имена полей тоже занимают место. Как должен ответить сервер при точном совпадении размера с пределом?"
      ]
    },
    {
      command: `http POST 8080/uploads '{"id":"small"}'`,
      en: [
        "Try a smaller form",
        "Keep the method and path. Send just the required id field. Look for a success code and the same id in the response.",
        "If the smaller form goes through, which explanations can you rule out? What else changed besides the number of bytes?"
      ],
      ru: [
        "Отправьте короткую форму",
        "Оставьте тот же метод и путь. Передайте только обязательное поле id. Проверьте код ответа и найдите в нём отправленный id.",
        "Если короткая форма прошла, какие причины можно исключить? Что ещё изменилось помимо размера запроса?"
      ]
    },
    {
      command: "logs",
      en: [
        "Check the server’s count",
        "Look in uploads.log. Did all bytes arrive? Distinguish a size rejection from a simulated transport stall.",
        "Check uploads.conf. Which two sizes, just one byte apart, would let you test both sides of the carrier’s limit?"
      ],
      ru: [
        "Сверьте подсчёт сервера",
        "Сверьте число полученных байтов в uploads.log с размером файла. Чем отличается отказ по размеру от остановки передачи в модели сети?",
        "Загляните в uploads.conf. Какие два размера с разницей в один байт помогут проверить и приём допустимой формы, и отказ при превышении?"
      ]
    }
  ],
  queue: [
    {
      command: INCIDENTS.queue.probe,
      en: [
        "Submit a print job",
        "Ask the printer to queue a new label. Look at the status and check whether the response contains the job ID or an error.",
        "An HTTP reply tells you the process can answer. What else has to happen before the printer can pick up a new job?"
      ],
      ru: [
        "Отправьте задание на печать",
        "Поставьте новую этикетку в очередь. Посмотрите код ответа и проверьте, вернулся ли номер задания или сообщение об ошибке.",
        "Ответ HTTP показывает, что процесс принимает запросы. Что ещё должно произойти, прежде чем принтер сможет забрать задание?"
      ]
    },
    {
      command: "logs",
      en: [
        "Locate the failed operation",
        "Find the latest POST in queue.log. Look nearby for an operation, a location and the reason the operating system gives.",
        "Does the message describe a failure to read an existing job or to create a new one? Which location will you check first?"
      ],
      ru: [
        "Найдите неудачную операцию",
        "Найдите последний POST в queue.log. В соседних строках поищите название операции, путь и сообщение об ошибке от операционной системы.",
        "Сервис пытался прочитать старое задание или создать новое? Какой путь стоит проверить в первую очередь?"
      ]
    },
    {
      command: "df -h /work",
      en: [
        "Check available space",
        "The spool lives under /work. Read Avail to see how much space this filesystem has for another small job.",
        "A full disk can also stop new files appearing. Does the space left here explain the particular error you saw in queue.log?"
      ],
      ru: [
        "Проверьте свободное место",
        "Папка очереди находится в /work. Столбец Avail показывает, сколько места на этой файловой системе осталось для нового задания.",
        "Заполненный диск тоже мешает создавать файлы. Согласуется ли остаток места с конкретной ошибкой в queue.log?"
      ]
    },
    {
      command: "ls -ld spool spool/pending.json",
      en: [
        "Compare file and directory",
        "The row starting with d describes the directory. The next three characters show the owner’s rights. Compare them across the two rows.",
        "The letter w means write access. When a new filename appears, which of these two rows describes the object that changes?"
      ],
      ru: [
        "Сравните файл и папку",
        "Строка с буквой d в начале описывает папку. Следующие три символа показывают права владельца. Сравните их в двух строках.",
        "Буква w означает право записи. Когда в очереди появляется новое имя файла, какой из этих двух объектов меняется?"
      ]
    }
  ],
  prices: [
    {
      command: INCIDENTS.prices.probe,
      en: [
        "Read the displayed price",
        "Look for cents in the reply and compare it with the last price the catalog accepted. Keep this first reading for comparison.",
        "HTTP 200 means the read succeeded. Which number in the incident report tells you whether the data is up to date?"
      ],
      ru: [
        "Проверьте цену на витрине",
        "Найдите cents в ответе и сравните с последней ценой, которую принял каталог. Запомните число для следующей проверки.",
        "Код HTTP 200 означает, что чтение прошло успешно. Какое число из заявки поможет понять, актуальна ли цена?"
      ]
    },
    {
      command: `http POST 8080/prices '{"id":"tea","cents":520}'`,
      en: [
        "Set a test price",
        "Use a distinct price for the same product. Check the status, id and cents returned by the write so you can trace this change.",
        "If the response shows the submitted amount, what do you still need to check from a shopper’s point of view?"
      ],
      ru: [
        "Задайте тестовую цену",
        "Передайте новую цену для того же товара. Сверьте код ответа, id и cents, чтобы узнать эту цену при следующем чтении.",
        "Если в ответе на запись вернулась отправленная сумма, что ещё нужно проверить со стороны покупателя?"
      ]
    },
    {
      command: "http GET 8080/prices/tea",
      en: [
        "Read it back immediately",
        "Compare cents with the first read and with the write. Keep the service running so you can see what the next shopper sees.",
        "If two replies disagree about the same product, where could the reader be getting a different copy of the price?"
      ],
      ru: [
        "Сразу запросите цену снова",
        "Сравните cents с первым чтением и с ответом на запись. Оставьте процесс запущенным, чтобы увидеть цену глазами следующего покупателя.",
        "Если для одного товара пришли разные суммы, откуда сервис мог взять ещё одну копию цены?"
      ]
    },
    {
      command: "logs",
      en: [
        "Trace the price source",
        "Find the latest catalog write for tea in prices.log. Look at cents and source on the next read. Which copy did the shopper get?",
        "A cache keeps a copy for later reads. When should the service stop trusting that copy? When would you want it to keep using it?"
      ],
      ru: [
        "Найдите источник цены",
        "Найдите последнюю запись catalog write для tea в prices.log. Посмотрите cents и source при следующем чтении. Какую цену увидел покупатель?",
        "Кэш хранит копию для следующих чтений. В какой момент сервису пора перестать доверять этой копии? Когда её стоит использовать снова?"
      ]
    }
  ],
  rollout: [
    {
      command: INCIDENTS.rollout.probe,
      en: [
        "Look for a pattern",
        "Find the POST lines with peer numbers. Compare one failed write with the successful writes around it.",
        "If the service were briefly overloaded, would you expect failures to follow the same peer across two rotations?"
      ],
      ru: [
        "Поищите закономерность",
        "Найдите строки POST с номером peer. Сравните одну неудачную запись с успешными по соседству.",
        "Если дело в кратковременной перегрузке, будут ли сбои связаны с одним и тем же peer два круга подряд?"
      ]
    },
    {
      command: "procs",
      en: [
        "Identify the processes",
        "Look for service.py and compare the last words on its lines. Which processes handle orders and which one receives customer traffic?",
        "A running process may have opened a different socket than its callers expect. How would you see that?"
      ],
      ru: [
        "Найдите процессы",
        "Посмотрите на последние слова в строках с service.py. Какие процессы обрабатывают заказы, а какой принимает запрос клиента?",
        "Работающий процесс мог открыть другой сокет. Как узнать, куда на самом деле можно подключиться?"
      ]
    },
    {
      command: "sockets",
      en: [
        "Match listeners to workers",
        "Join the PID column to your process list. For each of the four replicas, note the port after the colon.",
        "Which ports in the traffic log have a matching listener? Did every listener appear in the log?"
      ],
      ru: [
        "Сопоставьте порты и процессы",
        "Сверьте столбец PID со списком процессов. Для каждого из четырёх экземпляров выпишите порт после двоеточия.",
        "Каким портам из журнала соответствуют слушающие сокеты? Все ли такие сокеты встречались в журнале?"
      ]
    },
    {
      command: "cat rollout.conf",
      en: [
        "Reconstruct one rotation",
        "Follow the list in order. Predict which attempts will succeed and compare your prediction with the log.",
        "How could you detect a change that removed the symptom but quietly reduced capacity?"
      ],
      ru: [
        "Проследите один круг",
        "Пройдите по списку по порядку. Предскажите, какие попытки пройдут, и сверьтесь с журналом.",
        "Какая проверка покажет, что ошибка исчезла, но часть мощности потеряна?"
      ]
    }
  ],
  papers: [
    {
      command: INCIDENTS.papers.probe,
      en: [
        "Read the queue depth",
        "Find pending in the response. It counts jobs still waiting for acknowledgement. What does it say about the archive?",
        "Think of the path from acceptance through processing to storage. Which stages can you prove independently?"
      ],
      ru: [
        "Проверьте длину очереди",
        "Найдите pending в ответе. Это число заданий, для которых ещё нет подтверждения. Что оно говорит об архиве?",
        "Проследите путь от приёма через обработку до записи. Для каких этапов есть независимые подтверждения?"
      ]
    },
    {
      command: "head -n 2 accepted.ndjson delivered.ndjson",
      en: [
        "Compare the two ledgers",
        "Read the first invoices under each filename. Match id and pages one document at a time.",
        "Two documents can have the same number of pages. Why would comparing only page counts hide some failures?"
      ],
      ru: [
        "Сравните два журнала",
        "Посмотрите на первые счета под каждым именем файла. Сопоставьте id и pages для каждого документа.",
        "У двух документов может быть поровну страниц. Какие ошибки ускользнут, если сравнивать только число страниц?"
      ]
    },
    {
      command: "head -n 12 papers.log",
      en: [
        "Follow the interrupted job",
        "Compare invoice-7 and invoice-8. Find the attempt number, interrupt point, process exit status and acknowledgement.",
        "A nonzero exit means processing stopped unexpectedly. Which event would cause the queue to try this job again?"
      ],
      ru: [
        "Проследите прерванное задание",
        "Сопоставьте invoice-7 и invoice-8. Найдите номер попытки, момент остановки, код выхода процесса и подтверждение.",
        "Ненулевой код выхода означает, что обработка прервалась. При каком условии очередь вернёт задание в работу?"
      ]
    },
    {
      command: "cat papers.conf",
      en: [
        "Consider both failure windows",
        "Look at the broker and archive policies. Predict the number of copies if the worker stops just before a write, then just after one.",
        "Try fresh IDs with interrupt set to before and after. Compare both journals after each request. What would one uninterrupted job prove?"
      ],
      ru: [
        "Разберите два момента сбоя",
        "Посмотрите на правила очереди и архива. Сколько копий получится, если обработчик остановится прямо перед записью? А если сразу после неё?",
        "Попробуйте новые ID с полем interrupt, сначала before, затем after. Сверьте оба журнала. Что показало бы одно непрерывное задание?"
      ]
    }
  ],
  coupon: [
    {
      command: INCIDENTS.coupon.probe,
      en: [
        "Read the cashier’s decision",
        "Compare the HTTP status with applied. A successful request can still leave the shopper paying full price.",
        "How could you tell a rejected coupon from an unavailable checkout?"
      ],
      ru: [
        "Прочитайте решение кассы",
        "Сопоставьте статус HTTP со значением applied. Покупатель может получить успешный ответ и заплатить полную цену.",
        "Как отличить отклонённый купон от недоступной кассы?"
      ]
    },
    {
      command: "cat trial.json",
      en: [
        "Reconstruct the purchase",
        "Read day and at. The final Z means UTC. Add the east store’s two-hour offset and compare the result with local midnight.",
        "What local date would a shopper in the west store see at the same instant?"
      ],
      ru: [
        "Восстановите время покупки",
        "Найдите day и at. Буква Z в конце означает UTC. Прибавьте два часа для магазина east и сравните результат с местной полуночью.",
        "Какая дата в этот же момент будет на часах в магазине west?"
      ]
    },
    {
      command: "logs",
      en: [
        "Read the cutoff",
        "Compare at and expires in the latest coupon.log entry. The +00:00 suffix means both instants use UTC.",
        "Which local time does this cutoff represent? Would a request one second earlier be enough to distinguish the causes?"
      ],
      ru: [
        "Найдите время окончания",
        "Сравните at и expires в последней записи coupon.log. Окончание +00:00 означает, что оба момента указаны в UTC.",
        "Какому местному времени соответствует граница? Хватит ли одного запроса секундой раньше, чтобы различить причины?"
      ]
    },
    {
      command: "cat coupon.conf",
      en: [
        "Make a prediction for each store",
        "Look at the available clocks. Calculate when the discount should disappear in each store using the same calendar day.",
        "Test a second before, exactly at and a second after midnight. Which bug would an afternoon purchase miss?"
      ],
      ru: [
        "Сделайте прогноз для двух магазинов",
        "Посмотрите, какие часы доступны. Для одной календарной даты рассчитайте момент окончания скидки в каждом магазине.",
        "Проверьте секунду до полуночи, саму полночь и секунду после. Какую ошибку не покажет дневная покупка?"
      ]
    }
  ],
  alerts: [
    {
      command: INCIDENTS.alerts.probe,
      en: [
        "Read a four-minute replay",
        "Each sample is a minute of errors in percent. Match the four values to the four flags in firing.",
        "Which minute should have triggered a page?"
      ],
      ru: [
        "Разберите четыре минуты",
        "Каждое число в samples показывает процент ошибок за минуту. Сопоставьте числа с четырьмя значениями firing.",
        "На какой минуте должна была появиться тревога?"
      ]
    },
    {
      command: "http 8080/alerts",
      en: [
        "Inspect the running rule",
        "Read threshold and minutes. Predict how the service will respond to a single minute at 20%.",
        "Would the current rule wake you up?"
      ],
      ru: [
        "Проверьте действующее правило",
        "Прочитайте threshold и minutes. Предскажите реакцию на одну минуту с 20% ошибок.",
        "Разбудит ли вас текущее правило?"
      ]
    },
    {
      command: "http POST 8080/alerts '{\"id\":\"spike\",\"samples\":[20,0]}'",
      en: [
        "Test the opposite risk",
        "Compare the first flag with the earlier sustained incident. The second minute is healthy.",
        "Compare the firing flags with the pager acknowledgements. When should a second page be sent?"
      ],
      ru: [
        "Проверьте обратный риск",
        "Сопоставьте первый флаг с долгим сбоем из начала задания. На второй минуте ошибок больше нет.",
        "Сверьте флаги с подтверждениями пейджера. Когда нужно повторное уведомление?"
      ]
    },
    {
      command: "cat alerts.conf",
      en: [
        "Test the boundary",
        "Find the two independent controls. Imagine a good minute between two short spikes. Keep that case for your next check.",
        "How will you tell whether the window resets?"
      ],
      ru: [
        "Проверьте границу",
        "Найдите две независимые настройки. Представьте два коротких всплеска с минутой без ошибок между ними. Сохраните пример для проверки.",
        "Как убедиться, что отсчёт начинается заново?"
      ]
    }
  ],
  latency: [
    {
      command: INCIDENTS.latency.probe,
      en: [
        "Read the shift report",
        "Find the number of orders and the latency in milliseconds. Check whether errors slipped into either measurement.",
        "Would a single fast order explain this report?"
      ],
      ru: [
        "Прочитайте отчёт за смену",
        "Найдите число заказов и задержку в миллисекундах. Проверьте, не попали ли в расчёт неуспешные запросы.",
        "Может ли один быстрый заказ объяснить такой отчёт?"
      ]
    },
    {
      command: "head -n 13 access.tsv",
      en: [
        "Choose your rows",
        "Read the header. Find a request for another route, an error and a missing duration marked with a dash.",
        "Which duration includes the time outside the upstream service?"
      ],
      ru: [
        "Отберите строки",
        "Прочитайте заголовок. Найдите другой маршрут, ошибку и пропущенное время, отмеченное дефисом.",
        "Какое время включает задержку за пределами внутреннего сервиса?"
      ]
    },
    {
      command: "wc -l access.tsv",
      en: [
        "Check the denominator",
        "The line count includes a header. In awk, $2 is the second field and $5 is the fifth. Filter first, then count the surviving values.",
        "Should HTTP 201 and HTTP 200 both contribute?"
      ],
      ru: [
        "Проверьте размер выборки",
        "В число строк входит заголовок. В awk поле $2 второе, а $5 пятое. Сначала отфильтруйте строки, затем посчитайте оставшиеся значения.",
        "Попадут ли в выборку и HTTP 201, и HTTP 200?"
      ]
    },
    {
      command: "cat latency.conf",
      en: [
        "Find the rank",
        "Use sort -n for numbers. For 21 values the 95th percentile is at position 20 because 19.95 rounds up. Use your own count in the same calculation.",
        "How many values lie above the position you chose?"
      ],
      ru: [
        "Найдите позицию",
        "Для чисел используйте sort -n. Из 21 значения берут двадцатое, поскольку 19,95 округляют вверх. Повторите расчёт для своей выборки.",
        "Сколько значений останется после выбранной позиции?"
      ]
    }
  ],
  retries: [
    {
      command: INCIDENTS.retries.probe,
      en: [
        "Count calls behind one request",
        "Read the HTTP status and attempts together. The provider stayed overloaded throughout the request.",
        "How many extra calls followed the first attempt?"
      ],
      ru: [
        "Посчитайте вызовы",
        "Сопоставьте статус HTTP с attempts. Поставщик оставался перегруженным на протяжении всего запроса.",
        "Сколько вызовов добавилось к первой попытке?"
      ]
    },
    {
      command: "http POST 8080/retries '{\"id\":\"once\",\"state\":\"transient\"}'",
      en: [
        "Try a temporary fault",
        "Here the first call fails and the next can succeed. Compare the attempt count with overload.",
        "What would a rule that forbids every retry lose?"
      ],
      ru: [
        "Проверьте временный отказ",
        "Первый вызов завершится ошибкой, следующий уже может пройти. Сравните число попыток с overload.",
        "Что потеряется при полном запрете повторов?"
      ]
    },
    {
      command: "http POST 8080/retries '{\"id\":\"write\",\"state\":\"unsafe\"}'",
      en: [
        "Trace an uncertain write",
        "Read attempts and look up write in attempts.ndjson. A 504 describes what the caller heard. Check committed separately.",
        "How many writes did the provider record?"
      ],
      ru: [
        "Проследите запись без ответа",
        "Посмотрите attempts и найдите write в attempts.ndjson. Код 504 говорит о том, что увидел клиент. Отдельно проверьте committed.",
        "Сколько записей сделал поставщик?"
      ]
    },
    {
      command: "cat retries.conf",
      en: [
        "Calculate the worst case",
        "Group attempts.ndjson by client_attempt and gateway_attempt. How many calls did each layer make for the same request?",
        "Which cases should never spend a second attempt?"
      ],
      ru: [
        "Рассчитайте худший случай",
        "Сгруппируйте строки attempts.ndjson по client_attempt и gateway_attempt. Сколько вызовов сделал каждый уровень для одного запроса?",
        "В каких случаях вторую попытку тратить нельзя?"
      ]
    }
  ],
  probes: [
    {
      command: INCIDENTS.probes.probe,
      en: [
        "Separate the two decisions",
        "The model returns restart and traffic. Read them as two independent actions when the database disappears.",
        "Would restarting the API bring back the database?"
      ],
      ru: [
        "Разделите два решения",
        "Модель возвращает restart и traffic. Это два отдельных действия при потере связи с базой.",
        "Вернёт ли перезапуск API доступ к базе?"
      ]
    },
    {
      command: "http POST 8080/probes '{\"id\":\"api-8\",\"state\":\"hang\"}'",
      en: [
        "Compare a stuck process",
        "Now the process itself is stuck. Look for an action that should differ from the database outage.",
        "Should either worker accept new traffic?"
      ],
      ru: [
        "Сравните с зависанием",
        "Теперь завис сам процесс. Найдите действие, которое должно отличаться от реакции на отказ базы.",
        "Должен ли хоть один из этих процессов принимать запросы?"
      ]
    },
    {
      command: "logs",
      en: [
        "Check the underlying signals",
        "Compare heartbeat, live and ready on the dependency and hang lines. When do the indicators disagree?",
        "Which signal distinguishes the failures?"
      ],
      ru: [
        "Сравните сигналы",
        "Сопоставьте heartbeat, live и ready в строках dependency и hang. В какой ситуации показания расходятся?",
        "Какой сигнал отличает эти сбои?"
      ]
    },
    {
      command: "cat probes.conf",
      en: [
        "Predict startup and recovery",
        "Trace each decision back to its signal. Try start and healthy as the state in the original request.",
        "What would happen during warmup or after recovery?"
      ],
      ru: [
        "Предскажите запуск и восстановление",
        "Проследите, какой сигнал ведёт к каждому действию. Попробуйте значения start и healthy в поле state исходного запроса.",
        "Что произойдёт при прогреве и после восстановления?"
      ]
    }
  ],
  deploy: [
    {
      command: INCIDENTS.deploy.probe,
      en: [
        "Check the active release",
        "Read the production version in active. Each entry in decisions corresponds to one completed job.",
        "Did either job get skipped?"
      ],
      ru: [
        "Проверьте активный релиз",
        "Найдите рабочую версию в active. Каждое решение в decisions соответствует одному завершённому заданию.",
        "Пропустил ли контроллер хоть одно задание?"
      ]
    },
    {
      command: "cat jobs.json",
      en: [
        "Reconstruct the timeline",
        "File order shows when jobs finished. The start number shows when they began. A higher number means later.",
        "Which job started first and finished last?"
      ],
      ru: [
        "Восстановите порядок событий",
        "В файле задания идут по времени завершения. Номер start задаёт порядок запуска. Чем он больше, тем позже запуск.",
        "Какое задание началось первым, а закончилось последним?"
      ]
    },
    {
      command: "logs",
      en: [
        "Trace each decision",
        "Follow one race in finish order. Compare active immediately before and after the late job.",
        "Which line proves that a successful deployment was undone?"
      ],
      ru: [
        "Проследите решения",
        "Просмотрите одну гонку по порядку finish. Сравните active перед запоздавшим заданием и сразу после него.",
        "Какая строка доказывает, что успешную выкладку отменили?"
      ]
    },
    {
      command: "cat deploy.conf",
      en: [
        "Design a counterexample",
        "Imagine a new production rollback to version 39 while a staging job finishes. Think about both ordering and scope.",
        "Would the largest version always be the intended one?"
      ],
      ru: [
        "Придумайте контрпример",
        "Представьте явный откат рабочей версии до 39, пока в staging завершается задание. Учтите порядок событий и границы окружений.",
        "Всегда ли нужна версия с наибольшим номером?"
      ]
    }
  ],
  ledger: [
    {
      command: INCIDENTS.ledger.probe,
      en: [
        "Find the failed operation",
        "The API replies with 503. Check logs for the file name and the operation that failed.",
        "Is the API unreachable or is the ledger unreadable?"
      ],
      ru: [
        "Найдите сбойную операцию",
        "API возвращает 503. В logs найдите имя файла и операцию, которую выполнить не удалось.",
        "Недоступен сам API или он не может прочитать базу?"
      ]
    },
    {
      command: "cat confirmed.csv",
      en: [
        "Set the recovery target",
        "Treat each row as a confirmed payment. Read both the sequence number and the amount in cents.",
        "Would comparing only the last number catch a missing middle row?"
      ],
      ru: [
        "Определите цель восстановления",
        "Каждая строка означает подтверждённый платёж. Смотрите и на номер, и на сумму в центах.",
        "Обнаружится ли пропуск в середине, если сравнить только последний номер?"
      ]
    },
    {
      command: "for f in backup-*.db; do echo \"$f\"; python -m sqlite3 \"$f\" 'SELECT * FROM entries'; done",
      en: [
        "Compare the snapshots",
        "Each file name precedes its rows. Match each pair against the confirmation list. The timestamps alone cannot establish completeness.",
        "Which snapshot accounts for every payment exactly once?"
      ],
      ru: [
        "Сравните снимки",
        "Перед строками каждой копии выведено имя файла. Сопоставьте каждую пару со списком подтверждений. Времени создания для проверки полноты недостаточно.",
        "В какой копии каждый платёж представлен ровно один раз?"
      ]
    },
    {
      command: "cat ledger.conf",
      en: [
        "Plan a reversible change",
        "Identify the active file. Use a separate working copy so the originals remain available for comparison. Check which path a fresh process would read.",
        "How would you prove the API really switched to the recovered data?"
      ],
      ru: [
        "Спланируйте обратимое изменение",
        "Найдите активный файл. Работайте с отдельной копией, чтобы оригиналы остались для сверки. Проверьте путь, который прочитает новый процесс.",
        "Как убедиться, что API действительно переключился на восстановленные данные?"
      ]
    }
  ]
};

// Short probe names for the operations workbench and the recorded toolbar.
for (const [id, [en,ru]] of Object.entries({
  slowquery: [
    ["Read the SQLite plan","Switch regions","Compare predicates","Check the index"],
    ["Прочитайте план SQLite","Смените регион","Сравните условия","Проверьте индекс"]],
  regression: [
    ["Narrow the interval","Verify the report","Trace the search","Plan your probes"],
    ["Сузьте интервал","Сверьте отчёт","Проследите поиск","Выберите порядок проб"]],
  artifact: [
    ["Match the binaries","Fail a smoke test","Trace the upload","Inspect promotion rules"],
    ["Сверьте файлы","Сорвите smoke-тест","Найдите файл в логе","Проверьте правила выпуска"]],
  pipeline: [
    ["Time the runners","Change the lock file","Trace the jobs","Inspect dependencies"],
    ["Замерьте сборку","Смените lock-файл","Найдите паузы","Сверьте зависимости"]],
  backup: [
    ["Read the ZIP","Reconcile the next batch","Trace the replay","Check the destination"],
    ["Откройте ZIP","Сверьте вторую партию","Проследите повтор","Проверьте путь записи"]],
  zombies: [
    ["Count exit codes","Start another batch","Find the parent","Check how it waits"],
    ["Сверьте коды выхода","Запустите ещё партию","Найдите родителя","Проверьте ожидание"]],
  oom: [
    ["Rebuild the timeline","Swap worker roles","Match the kill events","Read the buffer policy"],
    ["Изучите историю памяти","Смените роли","Сверьте события OOM","Проверьте буферы"]],
  readonly: [
    ["Inspect the write","Compare two more volumes","Read retry results","Inspect writer access"],
    ["Разберите запись","Сравните ещё два тома","Проверьте повторы","Сверьте права"]],
  slo: [
    ["Split by client","Test the boundary","Find missing counts","Inspect the rule"],
    ["Сравните группы","Проверьте границу","Найдите пропуски","Изучите правило"]],
  tfplan: [
    ["Compare the actions","Add a late order","Inspect the apply log","Read the plan selector"],
    ["Сравните действия","Добавьте оплату","Изучите журнал","Проверьте выбор плана"]],
  starvation: [
    ["Measure queue wait","Extend the batch","Follow both queues","Review the scheduler"],
    ["Замерьте ожидание","Увеличьте партию","Сравните очереди","Проверьте планировщик"]],
  cutover: [
    ["Compare the sockets","Wait for tick nine","Read the route history","Inspect the pool"],
    ["Сравните сокеты","Проверьте такт 9","Проследите маршруты","Изучите пул"]]
})) {
  window.LESSONS[id].forEach((step,i) => {
    step.en[0] = en[i];
    step.ru[0] = ru[i];
  });
}
