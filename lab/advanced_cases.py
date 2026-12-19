"""Bilingual briefs and paired experiments for the reliability labs."""

CASES = {}
RU = {}
LESSONS = {}
OPENER = {}
TRANSLATIONS = {}


def _register(case, level, english, russian):
    # A control changes the workload in the same service, never its settings.
    commands = [
        f"""http POST 8080/{case} '{{"id":"sample"}}'""",
        f"""http POST 8080/{case} '{{"id":"contrast","trial":"control"}}'""",
        "logs",
        f"cat {case}.conf",
    ]
    steps = [dict(command=c) for c in commands]
    for lang, table, content in (("en", CASES, english), ("ru", RU, russian)):
        title, impact, goal, first, difference, trace, predict, review = content
        table[case] = dict(title=title, impact=impact, goal=goal, probe=commands[0],
                           hints=[difference, trace, predict], review=review)
        labels = (["Measure the impact", "Try a control", "Follow the events", "Plan a test"]
                  if lang == "en" else
                  ["Оцените последствия", "Сравните с контролем", "Изучите события", "Спланируйте проверку"])
        texts = [first, difference, trace, predict]
        clues = ([
            "The HTTP status describes this experiment. Which field shows the outcome for the customer?",
            "Compare sample with contrast. Both requests use the same running configuration.",
            f"Start at POST /{case} and match the nearby lines to sample or contrast by id.",
            f"Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. "
            f"The process is named {case}. Run check to measure your change.",
        ] if lang == "en" else [
            "Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?",
            "Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись.",
            f"Найдите POST /{case} и определите по id, к какому запросу относятся соседние строки.",
            f"Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. "
            f"Имя процесса — {case}. Для проверки используйте check.",
        ])
        for step, label, text, clue in zip(steps, labels, texts, clues, strict=True):
            step[lang] = [label, text, clue]
    OPENER[case] = [level, english[3], russian[3]]
    LESSONS[case] = steps


_register("receipt", 3, (
    "Two shipments after a restart",
    "A shopper retries after losing the reply. The warehouse receives two instructions for the same order.",
    "Keep one shipment and the first receipt across a worker restart. Ship a second order for the same item independently.",
    "Compare order IDs in the warehouse list. Two attempts may refer to a single purchase.",
    "The control retries after a second purchase. Check which order owns each receipt.",
    "Compare worker PIDs, the stored keys and the receipt returned to the buyer. What survived the interruption?",
    "Which choice controls the lifetime of a record? Which one identifies a purchase? Predict what changes after a restart.",
    "Explain how you distinguished a lost reply from a lost shipment. Which failure would also destroy the journal?",
), (
    "Две отправки после перезапуска",
    "Покупатель повторяет запрос после потери ответа. На склад поступают две заявки на один заказ.",
    "Сохраните одну отправку и исходную квитанцию после перезапуска обработчика. Второй заказ того же товара должен уйти отдельно.",
    "Сравните номера заказов в списке warehouse. Две попытки могут относиться к одной покупке.",
    "В контрольном опыте повтор приходит после второй покупки. Сверьте каждую квитанцию с номером заказа.",
    "Сравните PID обработчиков, ключи записей и полученную квитанцию. Что сохранилось после прерывания?",
    "Какой параметр влияет на срок жизни записи? Какой определяет покупку? Предскажите результат перезапуска.",
    "Как вы отличили потерю ответа от потери отправки? Какой сбой может уничтожить и журнал?",
))

_register("billing", 2, (
    "The API bill is too high",
    "Two billable events cost eight cents instead of six in the metering replay.",
    "Charge each event once at its rate when it occurred. Keep separate calls to the same API. The price doubles from 2 to 4 cents at minute 60.",
    "Compare the event list with charged. Find the event at the price boundary.",
    "Both events now use the same route. Compare their IDs and the price applied to each.",
    "Look at the minute and charge for each attempt. Did a charge occur twice or did a single charge use a different price?",
    "Which two choices affect the number of charges and the cost per event? Predict the result for a late arrival.",
    "How could two invoices have the same total and different errors? Name the records needed to reconcile them.",
), (
    "Завышенный счёт за API",
    "При воспроизведении двух платных вызовов итоговая сумма равна восьми центам вместо шести.",
    "Учтите каждое событие один раз по тарифу на момент вызова. С 60-й минуты цена растёт с 2 до 4 центов. Разные вызовы одного API оплачиваются отдельно.",
    "Сравните события со списком charged. Найдите вызов на границе смены тарифа.",
    "Теперь оба события относятся к одному маршруту. Сопоставьте их номера и начисленные суммы.",
    "Сравните минуту и сумму по каждой попытке. Начисление прошло дважды или одно событие оценили по другой цене?",
    "От чего зависят число начислений и цена события? Как на итог повлияет запоздавший вызов?",
    "Как две разные ошибки могут дать одну и ту же сумму? Какие записи нужны для сверки?",
))

_register("drain", 3, (
    "Orders stall during an update",
    "The rollout replay loses an order as one worker leaves and its replacement starts.",
    "Finish every accepted order, avoid sending traffic to a warming worker and return that worker to service once ready.",
    "Compare accepted and completed. Find the order missing from the second list.",
    "The control changes how long the old request takes. Follow both the retiring worker and the replacement.",
    "Read the phases in order. Was the missing operation already running or assigned to a new worker?",
    "Which policy governs work in progress? How does the router decide when to include the new replica?",
    "What signal proves that a worker can take new traffic? How would you bound a real drain if an operation never finished?",
), (
    "Заказы зависают во время обновления",
    "При воспроизведении релиза один заказ теряется во время замены обработчика.",
    "Завершите все принятые заказы. Направляйте запросы на новую реплику только после прогрева и обязательно верните её в работу.",
    "Сопоставьте accepted и completed. Какого заказа нет во втором списке?",
    "В контрольном опыте меняется длительность старого запроса. Проследите за обеими репликами.",
    "Восстановите порядок событий. Пропавший заказ уже обрабатывался или его назначили новой реплике?",
    "Что определяет судьбу начатых операций? Когда маршрутизатор включает новую реплику в работу?",
    "Как проверить готовность обработчика к трафику? Чем ограничить ожидание, если операция никогда не завершится?",
))

_register("backlog", 3, (
    "The queue stays full",
    "A worker stops catching up after a traffic burst. The queue replay uses fixed time steps.",
    "Drain two bursts, deliver each accepted ID exactly once and keep at most four jobs in flight. A busy producer may be asked to retry.",
    "Read the queue depths from left to right. At which point does incoming traffic stop?",
    "Compare the smaller burst with the previous run. Do the workers make progress while the producer is idle?",
    "Match accepted IDs against completed IDs. Check for an acknowledgement without a corresponding delivery.",
    "Which controls govern consumption and admission? Predict the effect when every slot is occupied.",
    "What distinguishes a drained queue from a dropped batch? Explain how the caller learns a retry is needed.",
), (
    "Очередь не разгружается",
    "После всплеска запросов обработчик перестаёт разбирать очередь. В модели время идёт фиксированными шагами.",
    "Разгрузите очередь после двух пиков. Доставьте каждый принятый ID один раз. В работе не более четырёх заданий. Допустим явный отказ с просьбой повторить запрос.",
    "Прочитайте глубину очереди слева направо. Когда перестают поступать новые задания?",
    "Сравните с меньшей нагрузкой. Работает ли обработчик, пока отправитель простаивает?",
    "Сопоставьте принятые и доставленные ID. Есть ли подтверждение приёма без соответствующей доставки?",
    "Какие параметры управляют обработкой и приёмом? Что произойдёт при заполнении всех мест?",
    "Как отличить разгруженную очередь от потерянной пачки? Как отправитель узнаёт о необходимости повтора?",
))

_register("clients", 2, (
    "Older clients fail to connect",
    "A legacy application cannot open the store. A local TLS model compares trust paths and endpoint names.",
    "Support both client trust stores and their documented hostnames. Reject an unknown hostname and an unrelated trust root.",
    "Compare the hostname requested by each client with the names covered by the certificate.",
    "The control includes an unlisted hostname and a different trust root. Which sessions should fail?",
    "Inspect path and name separately. Does the server offer a chain to an anchor this client trusts?",
    "Identify the setting that selects the certificate and the one that selects the chain. Which checks must stay enabled?",
    "Which result rules out a name mismatch? What evidence would you collect in a real TLS handshake?",
), (
    "Старые клиенты не подключаются",
    "Старое приложение не открывает магазин. Локальная модель TLS сопоставляет цепочку доверия и имя узла.",
    "Обеспечьте подключение обоих клиентов со своими именами и хранилищами доверия. Отклоняйте неизвестное имя и посторонний корневой сертификат.",
    "Сравните запрошенное имя узла с именами, на которые выдан сертификат.",
    "Контроль включает незаявленное имя и другой корневой сертификат. Какие соединения должны завершиться ошибкой?",
    "Изучите path и name отдельно. Доходит ли цепочка сервера до доверенного для клиента корня?",
    "От чего зависят имена в сертификате и состав цепочки? Какие проверки должны оставаться включёнными?",
    "По чему можно исключить несовпадение имени? Что вы проверите при настоящем TLS-соединении?",
))

_register("cutover", 2, (
    "Traffic reaches the old release",
    "Requests still hit the retired service after a migration. The replay models cached addresses and pooled connections.",
    "Route all new calls to green by tick 3 while allowing a blue request started earlier to finish.",
    "Compare the destinations of a fresh connection and a reused connection at tick 3.",
    "A second client connects later. Does the destination eventually change even when no settings change?",
    "Read resolved and connected separately. How can two calls to the same name reach different versions?",
    "Compare the lifetime of an address with the lifetime of a socket. Predict what happens to a request in flight.",
    "Which observation separates a stale address from a reused connection? How could a forced switch affect a long upload?",
), (
    "Трафик попадает на старую версию",
    "После миграции запросы всё ещё приходят на прежний сервис. Модель учитывает кеш адресов и пул соединений.",
    "С такта 3 направляйте все новые вызовы на green. Запрос, начатый на blue до переключения, должен завершиться.",
    "Сравните адрес назначения нового и повторно использованного соединения на такте 3.",
    "Второй клиент подключается позже. Меняется ли адрес назначения со временем без правок конфигурации?",
    "Прочитайте resolved и connected отдельно. Как два вызова по одному имени могут попасть на разные версии?",
    "Сравните время жизни адреса и сокета. Что произойдёт с запросом в работе?",
    "Как отличить устаревший адрес от повторного использования соединения? Что произойдёт с большой загрузкой при резком переключении?",
))

_register("storage", 2, (
    "Writes fail with free space",
    "The export worker cannot create three new files. A temporary directory models an eight-file volume and a separate project quota.",
    "Write three new exports, retain the two pending files byte for byte and retire only acknowledged work. Respect the eight-file limit.",
    "Compare free bytes, available file slots and the project allocation. Which counter stops changing?",
    "The control starts with fewer old files. Compare how many new files each attempt can create.",
    "Read the first refusal and the counts before it. What still occupies slots after maintenance?",
    "Which setting limits this project? What evidence makes a file safe to remove? Work only through the simulated storage policy.",
    "How would you distinguish file count exhaustion from a byte quota on Linux? Which files must remain available?",
), (
    "Свободное место есть, запись не проходит",
    "Не удаётся создать три новых файла выгрузки. Во временном каталоге действует модель тома на восемь файлов с отдельной квотой проекта.",
    "Запишите три выгрузки, сохраните без изменений два ожидающих файла. Освобождать можно только подтверждённые записи. Лимит тома — восемь файлов.",
    "Сравните свободные байты, места для файлов и квоту проекта. Какой счётчик перестал меняться?",
    "В контрольном опыте меньше старых файлов. Сколько выгрузок удалось создать в каждом случае?",
    "Найдите первый отказ и значения счётчиков перед ним. Какие файлы занимают место после обслуживания?",
    "Что ограничивает проект? Какие файлы можно освободить? Изменяйте только политику учебного хранилища.",
    "Как в Linux отличить исчерпание числа файлов от квоты на байты? Какие файлы должны остаться доступными?",
))

_register("writers", 3, (
    "Concurrent writes stall",
    "A second writer cannot commit a change while two SQLite connections update the same account.",
    "Commit each increment exactly once. Keep both changes, close the first transaction and allow another write.",
    "Follow the two database connections. Compare the first lock conflict with the final commit state.",
    "The control starts the second write later. Compare the order of commits and conflicts.",
    "Which transaction was open when the other attempted to write? Was another attempt made after release?",
    "Predict the balance if the first writer gives up its transaction. When is a retry useful?",
    "What demonstrated that both changes survived? What would change in a database with row-level locking?",
), (
    "Параллельная запись зависает",
    "Два соединения SQLite меняют один счёт. Второму не удаётся зафиксировать изменение.",
    "Зафиксируйте каждое начисление ровно один раз. Сохраните обе суммы, завершите первую транзакцию и разрешите следующую запись.",
    "Проследите за двумя соединениями. Сопоставьте первый конфликт блокировок и итог транзакций.",
    "В контрольном опыте вторая запись начинается позже. Сравните порядок фиксации и конфликтов.",
    "Какая транзакция была открыта во время записи из другого соединения? Была ли попытка после освобождения ресурса?",
    "Каким станет баланс при отказе от первой транзакции? Когда повтор полезен?",
    "Как вы подтвердили сохранность обоих начислений? Как изменится разбор для базы с блокировками на уровне строк?",
))

_register("profile", 2, (
    "A profile update disappears",
    "A user gets the old profile immediately after saving a change. The replay uses a primary and a lagging replica.",
    "Show each author their own latest change immediately. Keep unrelated reads and caught-up reads on the replica.",
    "Compare the version acknowledged on write with the first version returned to the author.",
    "The replica catches up earlier. Compare the nodes serving the author and a different reader.",
    "Follow write, replay and read positions. Which position was visible at the time of each read?",
    "What information would let the router choose a node for just one session? Consider other readers during lag.",
    "How did you prove a committed write was temporarily invisible? What resource cost would a primary-only policy introduce?",
), (
    "Изменения профиля пропадают",
    "Сразу после сохранения пользователю видна старая версия профиля. В модели есть основной узел и отстающая реплика.",
    "Сразу покажите автору его последние изменения. Обслуживайте остальные чтения и запросы после синхронизации с реплики.",
    "Сопоставьте подтверждённую при записи версию с первой версией, которую прочитал автор.",
    "Реплика синхронизируется раньше. Сравните узлы, обслужившие автора и другого читателя.",
    "Проследите за позициями записи, репликации и чтения. Какие данные были доступны в момент чтения?",
    "Какие сведения помогут выбрать узел только для этой сессии? Что увидят другие читатели во время задержки?",
    "Как вы установили, что зафиксированная запись была временно не видна? Чем обойдётся чтение только с основного узла?",
))

_register("report", 2, (
    "Latency looks better as complaints grow",
    "A dashboard reports a faster p95 while more customers encounter errors. Each replay generates a synthetic request window.",
    "Calculate nearest-rank p95 for successful requests with measured duration, the error rate over all requests and the count of missing durations.",
    "Compare the tail of the durations with the reported p95. Read the status of the fastest response.",
    "The control changes the window size and failure count. Does the denominator still match the total traffic?",
    "Reconstruct how many durations reached the percentile calculation. Where did the missing measurements go?",
    "Predict how a fast failure or a missing duration affects the rank. Which totals should be independent of that choice?",
    "How could p95 improve during an outage? Explain what a readout of zero would mean with an empty sample.",
), (
    "Жалоб больше, а задержка ниже",
    "Панель показывает улучшение p95 на фоне роста числа ошибок у клиентов. Каждый опыт создаёт синтетическое окно запросов.",
    "Вычислите p95 методом ближайшего ранга для успешных запросов с измеренной длительностью. Покажите долю ошибок среди всех запросов и число пропусков.",
    "Сравните наибольшие задержки с p95. Какой статус вернул самый быстрый запрос?",
    "В контрольном опыте меняются размер окна и число ошибок. Совпадает ли знаменатель с общим числом запросов?",
    "Восстановите число замеров для расчёта перцентиля. Что произошло с пропусками?",
    "Как повлияет на ранг быстрый отказ или пропуск замера? Какие счётчики должны остаться независимыми от этого выбора?",
    "Почему p95 может улучшиться во время сбоя? Что значит нулевое значение при пустой выборке?",
))

_register("canary", 3, (
    "A release hurts a small group",
    "A release replay promotes a new version while users of that version report timeouts.",
    "Stop promotion when at least 5% of the new version's calls fail, including timeouts. Keep the stable version serving. Promote a healthy build.",
    "Compare failures in the candidate group with failures across the entire population.",
    "The control uses a healthy version with occasional errors. Which decision is appropriate now?",
    "Examine which calls made it into the denominator. How many clients failed before a status arrived?",
    "Which observations identify the affected group and which indicate a failure? Consider both timeouts and HTTP errors.",
    "What would a global average hide during a small rollout? Name a reason to require a larger sample before promotion.",
), (
    "Релиз ухудшает работу части пользователей",
    "Модель выпуска продолжает развёртывание версии, хотя её пользователи жалуются на тайм-ауты.",
    "Остановите выпуск при доле отказов новой версии от 5%, включая тайм-ауты. Сохраните стабильную версию в работе. Исправная сборка должна пройти.",
    "Сравните долю отказов в группе новой версии с долей отказов среди всех пользователей.",
    "В контрольном опыте версия работает с редкими ошибками. Какое решение уместно теперь?",
    "Проверьте, какие вызовы вошли в знаменатель. Сколько клиентов получили отказ до появления кода ответа?",
    "Какие данные обозначают затронутую группу, а какие описывают отказ? Учтите и тайм-ауты, и ошибки HTTP.",
    "Что скрывает среднее при выпуске на небольшую аудиторию? Зачем может понадобиться более крупная выборка?",
))

_register("rollback", 3, (
    "Updates vanish after a rollback",
    "After rollback, edits from an older client disappear. The model interleaves updates from two schema versions.",
    "Read each saved name through both API versions and retain the other client's preferences through concurrent updates and rollback.",
    "Compare the name submitted by the old client with what each version reads back.",
    "The control reverses the order of edits. Which independent field is at risk now?",
    "Trace each update from its original revision. Compare the fields sent with those actually written.",
    "What should happen to a field absent from an older request? How should a delayed write handle a newer revision?",
    "How would you demonstrate compatibility during an actual rollback? Which stale write could erase another user's change?",
), (
    "После отката теряются изменения",
    "После отката пропадают правки из старого клиента. В модели чередуются обновления двух версий схемы.",
    "Обе версии API должны читать каждое сохранённое имя. При одновременных обновлениях и откате сохраните настройки другого клиента.",
    "Сопоставьте имя, переданное старым клиентом, с тем, что читается через каждую версию.",
    "Контрольный опыт меняет порядок правок. Какое независимое поле теперь под угрозой?",
    "Проследите за исходной версией каждой правки. Сравните переданные и записанные поля.",
    "Как быть с полем, которого нет в старом запросе? Как должна обрабатываться запоздавшая запись поверх новой версии?",
    "Как проверить совместимость при настоящем откате? Какая запоздавшая запись способна стереть чужое изменение?",
))



TRANSLATIONS.update({
    "Incomplete experiment response": "Не удалось получить полный результат опыта",
    "Shipment after restart": "Отправка после перезапуска",
    "Order repeated at the warehouse": "На склад дважды пришёл один заказ",
    "One shipment after restart": "После перезапуска отправка одна",
    "Second purchase": "Вторая покупка",
    "Both same-item purchases must retain separate original receipts": "Для двух покупок одного товара нужны две отдельные исходные квитанции",
    "Worker restart": "Перезапуск обработчика",
    "The receipt journal must survive a change of worker PID": "Журнал квитанций должен сохраняться при смене PID обработчика",
    "API invoice": "Счёт за API",
    "Invoice differs from six cents": "Сумма счёта отличается от шести центов",
    "Six cents charged": "Начислено шесть центов",
    "Independent calls": "Независимые вызовы",
    "Honor separate calls to the same route at their original rates": "Каждый вызов одного маршрута должен учитываться по тарифу на момент вызова",
    "Orders during rollout": "Заказы во время выпуска",
    "An accepted order stalled": "Принятый заказ не завершён",
    "Three orders completed": "Завершены три заказа",
    "Traffic after warmup": "Трафик после прогрева",
    "The new worker must take traffic after warmup": "После прогрева новый обработчик должен принимать запросы",
    "Long request": "Длительный запрос",
    "Complete an earlier order even when it lasts four ticks": "Заказ в работе должен завершиться, даже если на него нужно четыре такта",
    "Queue recovery": "Разгрузка очереди",
    "Jobs remain after the burst": "После пика остались невыполненные задания",
    "Both bursts drained": "Обе волны заданий обработаны",
    "Delivery accounting": "Учёт доставки",
    "Account for each arrival and deliver every accepted job exactly once": "Учтите все запросы и доставьте каждое принятое задание ровно один раз",
    "Worker capacity": "Лимит обработчика",
    "No more than four jobs in flight during either burst": "Во время обоих пиков одновременно в работе не более четырёх заданий",
    "Store access": "Доступ к магазину",
    "Store connection failed": "Не удалось подключиться к магазину",
    "Both clients reached the store": "Оба клиента подключились к магазину",
    "Invalid peers": "Недопустимые подключения",
    "Reject an unlisted hostname and an unrelated trust root": "Отклоняйте незаявленное имя узла и посторонний корневой сертификат",
    "New requests": "Новые запросы",
    "Old release still serving": "Прежняя версия всё ещё получает запросы",
    "New requests reach green": "Новые запросы приходят на green",
    "Earlier request": "Запрос в работе",
    "Preserve the request already assigned to blue": "Сохраните запрос, уже назначенный blue",
    "Export writes": "Запись выгрузок",
    "Export write failed": "Не удалось записать выгрузку",
    "Three exports saved": "Сохранены три выгрузки",
    "Pending exports": "Ожидающие выгрузки",
    "Keep both pending files intact under different directory loads": "Сохраните оба ожидающих файла без изменений при разном заполнении каталога",
    "Second writer": "Второе соединение",
    "Second credit stalled": "Второе начисление зависло",
    "Second credit committed": "Второе начисление зафиксировано",
    "Committed balance": "Подтверждённый баланс",
    "Apply both credits exactly once and release the lock": "Внесите оба начисления ровно один раз и снимите блокировку",
    "Profile readback": "Чтение профиля",
    "Author saw stale data": "Автору видны устаревшие данные",
    "Latest revision visible to author": "Автор видит последнюю версию",
    "Replica traffic": "Трафик реплики",
    "Other sessions and synchronized reads must still use the replica": "Запросы других сессий и чтение после синхронизации должны идти на реплику",
    "Successful requests": "Успешные запросы",
    "Unexpected p95": "Значение p95 не совпало",
    "Both p95 values match": "Значения p95 совпали для обоих окон",
    "Missing durations": "Пропуски замеров",
    "Count all missing durations in both windows": "Учтите все пропуски длительности в обоих окнах",
    "Error rate": "Доля ошибок",
    "Use the full population for the failure percentage": "При расчёте доли ошибок учитывайте весь поток запросов",
    "Rollout decision": "Решение о выпуске",
    "Affected build promoted": "Проблемная сборка прошла проверку допуска",
    "Affected build stopped": "Выпуск проблемной сборки остановлен",
    "Healthy rollout": "Выпуск исправной версии",
    "Allow healthy candidates to proceed": "Исправные сборки должны получать допуск",
    "Exact threshold": "Точная граница",
    "Stop at exactly 5% while the stable version serves traffic": "Остановите выпуск при доле отказов ровно 5% и сохраните стабильную версию в работе",
    "Name after rollback": "Имя после отката",
    "Saved name lost": "Сохранённое имя потеряно",
    "Both versions read the new name": "Обе версии читают новое имя",
    "Concurrent preferences": "Параллельное изменение настроек",
    "Keep both changes when the order of writes changes": "Сохраните обе правки при смене порядка записи",
})


_register("storefront", 2, (
    "Someone else’s cart",
    "Both shops return 200. A Bay shopper sees tea from Hill instead of pears.",
    "Keep the carts separate in both visit orders, including after an edit. Return nothing for unknown shops and keep two cache hits per run.",
    "Read the first three rows. Which two shops used the same cart ID?",
    "Bay now goes first. Does the wrong item follow the shop or the order of visits?",
    "Find the first wrong read in logs. Was the backend correct? Was this a hit?",
    "Predict the fourth and fifth items after the first shopper adds milk. Which read should reuse data?",
    "Why can switching off the cache hide the symptom? How would you distinguish a stale cart from a different shopper’s cart?",
), (
    "Чужая корзина",
    "Оба магазина отвечают 200. Покупатель Bay видит чай из Hill вместо груш.",
    "Разделите корзины при любом порядке посещений и после правки. Неизвестный магазин не получает данных. Сохраните два попадания в кеш за опыт.",
    "Сравните первые три строки. Какие магазины использовали один номер корзины?",
    "Теперь первым идёт Bay. Ошибка привязана к магазину или к порядку посещений?",
    "Найдите первое неверное чтение в logs. Куда направлен запрос? Было ли попадание в кеш?",
    "Первый покупатель добавил молоко. Предскажите четвёртый и пятый ответы. Какой можно взять из кеша?",
    "Почему отключение кеша может скрыть симптом? Как отличить старую версию корзины от чужой?",
))

_register("blindspot", 3, (
    "A silent dashboard",
    "Orders are failing, but the dashboard shows no errors.",
    "Count failed requests. Page once per error episode or two consecutive missing windows. Tolerate a single gap and detect a relapse.",
    "Each row lists ingress requests, measured responses and errors. What does the first row actually cover?",
    "The control starts with a single gap. Compare it with the longer gap near the end.",
    "Compare ingress, feed and measured for the same minute. Where does the count first change?",
    "Predict the page minutes for two bad windows, a recovery and a new failure.",
    "How could an apparently perfect error rate coincide with a complete outage? Which independent count would you keep?",
), (
    "График замолчал",
    "Заказы по-прежнему падают, а на графике больше нет ошибок.",
    "Учтите ошибки. Поднимайте одну тревогу при сбое или двух пропусках подряд. Пропустите одиночный разрыв и заметьте новый сбой после восстановления.",
    "В строке число входящих запросов, измеренных ответов и ошибок. Что попало в первое измерение?",
    "В начале пропущена одна минута. Сравните с длинным разрывом ближе к концу.",
    "Сопоставьте ingress, feed и measured за одну минуту. На каком шаге изменилось число запросов?",
    "Предскажите минуты тревог для двух плохих окон, восстановления и нового сбоя.",
    "Как нулевая доля ошибок может совпасть с полным отказом? Какой независимый счётчик вы бы оставили?",
))

_register("digest", 1, (
    "Missing shift summary",
    "The manual job finds the orders. The scheduled job publishes an empty summary.",
    "Produce both shift totals in a clean process. Count each order once on rerun and leave the journal intact.",
    "Compare manual and scheduled. Which order IDs should appear in the morning shift?",
    "The two probe runs each retain just one part of the manual environment. Which one finds the orders?",
    "Read cwd and SHIFT_ROOT in logs for each probe. What else changed between the two runs?",
    "Predict the totals for am, am, pm. What would an empty environment change?",
    "Which assumptions about the launch directory and environment can a successful manual run hide? How did you exclude duplicates?",
), (
    "Пропала сводка за смену",
    "Вручную заказы попадают в сводку. По расписанию приходит пустой отчёт.",
    "Получите итоги обеих смен в чистом процессе. При повторе учтите каждый заказ один раз и сохраните исходный журнал.",
    "Сравните manual и scheduled. Какие номера заказов должны попасть в утреннюю смену?",
    "В каждом запуске probe сохранено одно условие ручного запуска. В каком из них нашлись заказы?",
    "Сверьте cwd и SHIFT_ROOT в logs для двух запусков probe. Что ещё изменилось?",
    "Предскажите суммы для am, am, pm. Что изменится при пустом окружении?",
    "Какие зависимости от каталога и окружения скрывал ручной запуск? Как вы исключили дубли?",
))

_register("flush", 3, (
    "Lost on shutdown",
    "Three events were acknowledged before the update. They are missing from the journal after shutdown.",
    "Keep all three IDs across both stop points. Refuse work during shutdown and replay once in a new worker without duplicates.",
    "Compare accepted and saved before looking at replay. Can a successful retry hide loss?",
    "The worker now stops at checkpoint instead of intake. Which IDs survived before replay?",
    "Follow pending, staged and committed in logs. What remained in memory at each stop?",
    "Predict saved and replay after a stop with three accepted events and one late request.",
    "When is an acknowledgement safe during a graceful stop? What extra guarantee would a sudden crash require?",
), (
    "Потеря при остановке",
    "Перед обновлением обработчик подтвердил три события. После остановки их нет в журнале.",
    "Сохраните три ID в обеих точках остановки. Закройте приём на время завершения и повторите доставку в новом процессе без дублей.",
    "Сначала сопоставьте accepted и saved. Может ли успешный повтор в replay скрыть потерю?",
    "Теперь процесс завершается на этапе checkpoint. Какие ID сохранились до повтора?",
    "Проследите за pending, staged и committed в logs. Что оставалось в памяти при каждой остановке?",
    "Предскажите saved и replay для трёх принятых событий и одного опоздавшего запроса.",
    "Когда безопасно подтвердить приём при штатной остановке? Чего ещё потребует аварийное завершение?",
))

TRANSLATIONS.update({
    "Cart contents": "Содержимое корзин", "Wrong cart returned": "Вернулась чужая корзина",
    "Both carts isolated": "Корзины разделены", "Cache reuse": "Повторное чтение из кеша",
    "Two cache hits in each shopping sequence": "Два попадания в кеш в каждом опыте",
    "Request coverage": "Охват запросов", "Failed requests missing": "Пропали запросы с ошибками",
    "Each measured failure is visible": "Все измеренные ошибки видны", "Alert transitions": "Переходы тревоги",
    "Page once per error episode or sustained gap": "Одна тревога на каждый сбой или длительный пропуск",
    "Scheduled summary": "Сводка по расписанию", "Shift summary missing": "Нет сводки за смену",
    "Both shifts published": "Обе сводки выпущены", "Shift totals": "Итоги смен",
    "Match each order once and preserve the source journal": "Учтите каждый заказ один раз и сохраните исходный журнал",
    "Shutdown journal": "Журнал после остановки", "Acknowledged events lost": "Потеряны подтверждённые события",
    "Every accepted event persisted": "Все принятые события сохранены", "Restart replay": "Повтор после запуска",
    "Reject late intake and handle retries once in a new worker": "Отклоните поздний запрос и обработайте повторы без дублей в новом процессе",
})


_register("slowquery", 2, (
    "A lookup reads the entire table",
    "Search gets slower as the order archive grows. Different customers can share a reference.",
    "Use indexed search for exact references. Keep both matches and find a third order immediately after insertion.",
    "Read the SQLite plan and compare the IDs before and after the write.",
    "Change the reference. Does the second region use a different access path?",
    "Find the column and the expression SQLite compares. Which values differ only by case?",
    "Predict what a limit would do to customers who share a reference. Check the plan and all returned IDs.",
    "A matching index and predicate avoid a scan. Fast results still need to cover duplicates, case and fresh writes.",
), (
    "Поиск читает всю таблицу",
    "С ростом архива поиск заказа замедлился. У разных клиентов бывает одинаковый номер заявки.",
    "Добейтесь поиска по индексу с учётом регистра. Верните оба совпадения и найдите третий заказ сразу после записи.",
    "Прочитайте план SQLite и сравните номера строк до и после записи.",
    "Смените регион. Изменился ли путь поиска для другого номера заявки?",
    "Найдите столбец и выражение в условии. Какие значения отличаются только регистром?",
    "Что потеряет второй клиент при ограничении выборки? Проверьте и план, и все найденные строки.",
    "Индекс должен подходить к выражению в запросе. Проверка после вставки ловит потерянные совпадения и ошибки регистра.",
))

_register("regression", 2, (
    "Which build broke checkout",
    "Build 1 passed and build 12 failed. There was a single regression in between.",
    "Prove the last passing and first failing builds in at most four comparisons. Record your search order and report the pair.",
    "Count probes. Cross out builds ruled out by each successful or failed run.",
    "The control rechecks the reported versions. Could the first failure be earlier?",
    "Trace the interval. Try individual builds by adding a numeric build field to the POST body.",
    "Choose an ordered list of probes. Builds outside the remaining interval are skipped. Verify the two neighbours on the control.",
    "Every test can split the remaining range. A failing revision alone never proves that its predecessor passed.",
), (
    "Какая сборка сломала оплату",
    "Первая сборка прошла проверку, двенадцатая упала. За это время появилась одна регрессия.",
    "За четыре сравнения или меньше докажите последнюю исправную и первую сбойную сборки. Запишите порядок и отчёт о паре.",
    "Посчитайте пробы. После каждой отметьте версии, которые уже можно исключить.",
    "Контроль повторно проверяет версии из отчёта. Мог ли сбой появиться раньше?",
    "Проследите границы интервала. Чтобы проверить отдельную версию, добавьте в тело POST числовое поле build.",
    "Задайте порядок проб. Версии за пределами оставшегося интервала пропускаются. Сверьте соседей на контроле.",
    "Каждой пробой можно делить оставшийся интервал пополам. Чтобы установить начало сбоя, нужно подтвердить и предыдущую рабочую версию.",
))

_register("artifact", 2, (
    "Green CI, wrong binary",
    "A release passed CI but production serves different bytes. A newer upload is already on staging.",
    "Promote the exact tested bytes, keep staging intact and stop a candidate with a failed smoke test.",
    "Compare the two revisions and their SHA-256 digests.",
    "What stayed active after the second candidate failed its smoke test?",
    "Follow the tested revision through selection, cache lookup and promotion.",
    "Predict which revision a warm cache returns when a new upload arrives. Recheck both environments.",
    "A mutable tag or a shared cache can substitute a different build. Compare the bytes at the running end of the release.",
), (
    "CI зелёный, в проде другая сборка",
    "Выпуск прошёл CI, но в проде запущен другой файл. На тестовом стенде уже следующая версия.",
    "Выпустите проверенный файл, сохраните сборку на стенде и остановите кандидата с проваленным smoke-тестом.",
    "Сравните версии и контрольные суммы SHA-256 проверенного и запущенного файлов.",
    "Какая версия осталась активной после ошибки запуска второго кандидата?",
    "Проследите путь версии через выбор файла, чтение кэша и выпуск.",
    "Предскажите результат при прогретом кэше и новой загрузке. Снова проверьте оба окружения.",
    "Подвижная метка и общий кэш могут подменить сборку. Сверять файл нужно и после запуска в проде.",
))

_register("pipeline", 2, (
    "The build misses its deadline",
    "The release train leaves after eleven ticks. Two runners are available.",
    "Finish in eleven simulated ticks with lint, unit and smoke. Reject a red build and install changed dependencies.",
    "Read each timeline row as job, runner, start and finish. Locate idle time.",
    "The second run changes the lockfile. Compare the installed version and elapsed ticks.",
    "Which tasks depend on compilation? What happens on a cache hit?",
    "Try moving independent checks onto separate runners. Predict what a failed smoke test should block.",
    "A shorter critical path helps only if dependency changes invalidate the cache and every required job can still stop a release.",
), (
    "Сборка не успевает к выпуску",
    "На выпуск есть одиннадцать тактов и два исполнителя.",
    "Уложитесь в 11 тактов модели с lint, unit и smoke. Остановите плохой выпуск и обновите изменившиеся зависимости.",
    "Строка графика показывает задачу, исполнителя, начало и конец. Найдите простой.",
    "Во втором запуске поменялся файл зависимостей. Сверьте версию и длительность.",
    "Какие задачи ждут компиляцию? Что меняет попадание в кэш?",
    "Разнесите независимые проверки по исполнителям. Что должен остановить упавший smoke-тест?",
    "Параллельные проверки сокращают критический путь. Для безопасного выпуска важны и свежий кэш, и право каждой проверки остановить выпуск.",
))

_register("backup", 3, (
    "The archive opens but orders are gone",
    "The ZIP passes its integrity check. Finance still cannot find a confirmed payment after restore.",
    "Rebuild every confirmed operation exactly once in a separate directory. Keep the original ZIP unchanged.",
    "Compare confirmed IDs with the restored rows, including the middle of the sequence.",
    "A second shift has an extra payment. Which records are duplicated in the journal?",
    "Check the range covered by the snapshot. Does its highest sequence number prove continuity?",
    "Compare replay after a watermark with a merge by ID. Choose where the restored file should go.",
    "A readable archive can hide a hole. Reconcile IDs, amounts and duplicates against an independent journal before switching.",
), (
    "Архив открывается, платежи пропали",
    "ZIP проходит проверку целостности. После восстановления бухгалтерия не находит подтверждённый платёж.",
    "Восстановите каждую подтверждённую операцию один раз в отдельном каталоге. Сохраните исходный ZIP без изменений.",
    "Сравните подтверждённые операции и восстановленные строки, включая середину списка.",
    "Во второй смене на один платёж больше. Какие записи повторяются в журнале?",
    "Проверьте диапазон снимка. Гарантирует ли последний номер отсутствие пропусков?",
    "Сравните догрузку после последнего номера и объединение по ID. Выберите место для результата.",
    "Даже исправный архив может содержать пропуск. Перед переключением нужно сверить номера, суммы и повторы с независимым журналом.",
))

_register("zombies", 2, (
    "Workers exit but slots stay busy",
    "Short jobs finish and process slots stay occupied. The supervisor must also report failed jobs.",
    "Collect every child in both batches and preserve all exit codes including the failed task.",
    "Compare started jobs, exit codes and states just before the safety cleanup.",
    "One extra worker exits. How does the number of uncollected children change?",
    "Find the parent and compare its wait results with the final cleanup count.",
    "Predict how many statuses the parent reads per batch and how it treats a nonzero exit.",
    "The parent must collect each child and keep its failure result. The lab reaps any leftovers after observation.",
), (
    "Задачи завершились, места заняты",
    "Короткие задачи закончились, но занимают места в таблице процессов. Диспетчер должен сообщать и об ошибках.",
    "Соберите статусы всех процессов в двух партиях. Сохраните код выхода неудачной задачи.",
    "Сверьте число запусков, коды выхода и состояния перед страховочной уборкой.",
    "В партии на один процесс больше. Как изменилось число несобранных статусов?",
    "Найдите родителя и сравните его результат с числом процессов, убранных после замера.",
    "Сколько статусов читает родитель за партию? Что он делает с ненулевым кодом?",
    "Родитель должен дождаться каждого потомка и сохранить ошибки. После замера лаборатория сама собирает оставшиеся статусы.",
))

_register("starvation", 2, (
    "A batch job crowds out the API",
    "The export queue keeps moving while interactive requests wait behind it.",
    "Keep both API waits within one tick. Complete every queued task once in order on one simulated worker.",
    "Read each completion as queue, sequence, arrival and start. Compute the wait.",
    "The second batch is larger and API arrivals move apart. Does waiting grow?",
    "Track the next worker slot when both queues have pending tasks.",
    "Which policy bounds waiting without discarding the backlog? Check completion order and counts.",
    "Fair scheduling bounds waiting for the smaller queue. Compare arrivals and completions to detect silent drops.",
), (
    "Экспорт вытеснил запросы API",
    "Экспорт продолжает работать, а пользователи ждут за всей очередью фоновых задач.",
    "Ограничьте ожидание обоих запросов одним тактом. На одном исполнителе модели выполните все задачи по порядку, без потерь.",
    "В строке результата указаны очередь, номер, время поступления и старта. Посчитайте ожидание.",
    "Во втором запуске экспорт длиннее, а запросы приходят реже. Как меняется ожидание?",
    "Кому достаётся следующий такт, когда заняты обе очереди?",
    "Как ограничить ожидание без сброса накопленных работ? Сверьте порядок и число завершений.",
    "Чередование очередей сокращает ожидание редких запросов. Пропущенные задания видны при сверке входа и завершений.",
))

TRANSLATIONS.update({
    "DNS and pool": "DNS и пул соединений",
    "Fresh and pooled connections agree at ticks three and nine": "Сверьте новые и повторные соединения на тактах 3 и 9",
    "Neighbor service": "Соседний сервис",
    "Keep the original neighbor on :8082": "Сохраните исходный соседний процесс на порту 8082",
    "Pager delivery": "Доставка дежурному",
    "Acknowledge one page per incident and one clear per recovery": "Подтвердите одно уведомление о сбое и одно о восстановлении",
    "Running artifact": "Запущенная сборка",
    "Match the tested build and the running artifact digest": "Сверьте контрольные суммы запущенной и проверенной сборок",
    "Buffer trend": "Память буферов",
    "Query plan": "План запроса",
    "Lookup scans the table": "Поиск перебирает таблицу",
    "Lookup uses an index": "Поиск идёт по индексу",
    "Matching orders": "Подходящие заказы",
    "Return every exact match and exclude other spellings": "Верните все точные совпадения с учётом регистра",
    "New writes": "Новые записи",
    "Find the new order after insertion": "Найдите новый заказ после вставки",
    "Release boundary": "Граница регрессии",
    "First failing build unproven": "Первая сбойная сборка не доказана",
    "Adjacent builds verified": "Соседние сборки проверены",
    "Probe budget": "Бюджет сравнений",
    "Prove both neighbours in four comparisons or fewer": "Подтвердите обе соседние версии за четыре сравнения или меньше",
    "Running binary": "Запущенный файл",
    "Production differs from CI": "В проде другая сборка",
    "Production matches the tested binary": "В проде проверенный файл",
    "Smoke gate": "Проверка запуска",
    "Stop a release on a failed smoke test": "Остановите выпуск при провале smoke-теста",
    "Staging identity": "Сборка в staging",
    "Leave the staging binary intact": "Сохраните файл тестового окружения",
    "Build duration": "Длительность сборки",
    "Build exceeds eleven ticks": "Сборка дольше 11 тактов",
    "Build meets the deadline": "Сборка укладывается в срок",
    "Mandatory jobs": "Обязательные этапы",
    "Keep lint, unit and smoke and reject a red build": "Сохраните lint, unit и smoke и остановите неудачный выпуск",
    "Fresh dependencies": "Свежие зависимости",
    "Install the changed lock on a second run": "Учтите изменение файла зависимостей при повторе",
    "Restore contents": "Содержимое копии",
    "Confirmed operations missing": "Не хватает подтверждённых операций",
    "Confirmed operations restored once": "Все операции восстановлены по одному разу",
    "Original archive": "Исходный архив",
    "Restore to a separate directory and preserve the original bytes": "Восстановите в отдельный каталог и сохраните исходный файл без изменений",
    "Child processes": "Дочерние процессы",
    "Exited children still waiting": "Остались завершившиеся процессы",
    "All children collected": "Родитель собрал все статусы",
    "Worker results": "Результаты задач",
    "Record every exit including failures in both batches": "Сохраните все коды выхода в обеих партиях, включая ошибки",
    "Interactive wait": "Ожидание API",
    "Interactive task waited too long": "Запрос API слишком долго ждал",
    "Both requests served within one tick": "Оба запроса ждали не больше такта",
    "Batch completion": "Пакетная очередь",
    "Finish every task once in queue order without dropping work": "Выполните все задачи по одному разу и по порядку",
})

TRANSLATIONS.update({'Worker memory': 'Память воркера',
 'Workers restarted under load': 'Под нагрузкой воркеры перезапускаются',
 'Six ticks within the limit': 'Шесть тактов в пределах лимита',
 'First victim': 'Первая жертва OOM',
 'Identify the first killed PID in both histories': 'В обеих историях найдите первый завершённый процесс',
 'Job continuity': 'Обработка заданий',
 'Complete every job once after replay': 'При повторе выполните каждое задание один раз',
 'Export retry': 'Повторная запись',
 'Export volume rejects writes': 'Том не принимает новые выгрузки',
 'All four writes succeeded': 'Запись прошла на четырёх томах',
 'Paid orders': 'Оплаченные заказы',
 'Retain the paid order and private access on every volume': 'Сохраните оплату и закройте посторонним '
                                                             'доступ на всех томах',
 'Volume diagnosis': 'Диагностика томов',
 'Correct the failed layer on each target': 'Устраните причину на каждом томе',
 'Client alert': 'Сигнал по клиенту',
 'App degradation went unnoticed': 'Деградация приложения осталась незамеченной',
 'App degradation detected': 'Деградация приложения обнаружена',
 'Error budget': 'Бюджет ошибок',
 'Recalculate whole requests for each client and include slow successes': 'Учтите медленные ответы и '
                                                                          'посчитайте целый бюджет по '
                                                                          'каждому клиенту',
 'Quiet boundary': 'Граница тревоги',
 'Keep healthy clients and the exact boundary quiet': 'Исключите тревогу у здорового клиента и на границе '
                                                      'бюджета',
 'Volume upgrade': 'Класс тома',
 'Storage change blocked': 'Изменение хранилища остановлено',
 'Tier two reached': 'Том переведён во второй класс',
 'Data continuity': 'Сохранность данных',
 'Preserve volume ID and every paid order including a late write': 'Сохраните ID тома и все заказы, '
                                                                   'включая позднюю запись',
 'Plan convergence': 'Сходимость плана',
 'Expect an empty second plan in both trials': 'В обоих опытах повторный план должен быть пуст'})

_register("oom", 3, (
    "Who died before the restart?",
    "Packing slips are missing. Both shop workers are back, and memory looks normal.",
    "Identify the first OOM victim in each replay. Keep the 128 MiB limit and process six jobs.",
    "Read history in time order. Map the first nonzero victim PID to initial_pids.",
    "The roles swap in the control. Which process had the larger peak, and which disappeared first?",
    "Compare each kill with the next PID and the drop in memory a second later.",
    "Predict what replay_mib and the job list will show if oversized jobs disappear.",
    "Show how a healthy last sample hides the outage. Which evidence proves the missing slips were printed?",
), (
    "Кто упал первым?",
    "В посылках не хватает накладных. Оба воркера снова работают, память в норме.",
    "Найдите первую жертву OOM в каждом повторе. Уложитесь в 128 МиБ и обработайте все шесть заданий.",
    "Читайте history по времени. Сопоставьте первый ненулевой PID жертвы с initial_pids.",
    "В контроле роли меняются местами. У кого был самый большой пик и кто исчез первым?",
    "Сопоставьте завершения с новыми PID и падением памяти через секунду.",
    "Что покажут replay_mib и список заданий, если пропустить тяжёлые накладные?",
    "Почему последняя точка скрывала аварию? Чем подтвердить, что все накладные напечатаны?",
))

_register("readonly", 2, (
    "Exports froze after maintenance",
    "Finance can read old orders, but the next export fails on two volumes.",
    "Restore all four writes in the volume model. Keep paid orders and team-only access.",
    "Read errno next to mount mode, free blocks, remaining quota and writer permission.",
    "The control has two other causes. When can free blocks coexist with a rejected write?",
    "Compare each write error with its retry. Check readback for both the old and new order.",
    "Which layer should change on each target? Which apparent repair would erase the archive?",
    "Describe the four failure modes. Why would you inspect the underlying device before remounting a real volume?",
), (
    "Выгрузки замерли после обслуживания",
    "Бухгалтер видит старые заказы, но свежая выгрузка не записывается на два тома.",
    "В модели томов восстановите запись во всех четырёх случаях. Сохраните оплаченные заказы и доступ только для команды.",
    "Сверьте errno с режимом тома, свободными блоками, остатком квоты и правом записи.",
    "В контроле ещё две причины. Когда запись запрещена даже при наличии свободных блоков?",
    "Сопоставьте каждую ошибку с повтором. Найдите старый и новый заказы в readback.",
    "Какой параметр надо изменить на каждом томе? При каком ремонте исчезнет архив?",
    "Объясните четыре отказа. Зачем проверять состояние устройства до перемонтирования реального тома?",
))

_register("slo", 3, (
    "The green dashboard missed the app",
    "The shop meets its target overall. App users still abandon checkout without a page.",
    "For each client, 99% of requests must succeed within 400 ms. Calculate the whole error budget and page above it.",
    "Each row lists requests, failures and slow successes. Which group spent its budget?",
    "In the control a client is exactly at its whole-request allowance. Should the pager ring?",
    "Compare requests and used per group. Where does averaging across clients hide the incident?",
    "Calculate the allowance for 249 requests. Predict the result of one more slow success.",
    "Explain why the app can be out of budget while the shop stays green. Which requests count twice if you mix populations?",
), (
    "Приложение тормозит, на графике всё хорошо",
    "Общий показатель магазина в норме. Клиенты уходят с оформления заказа в приложении, дежурный не получает сигнал.",
    "По каждому клиенту 99% запросов должны быть успешны за 400 мс. Считайте бюджет в целых запросах и вызывайте дежурного при превышении.",
    "В каждой строке идут запросы, ошибки и медленные успешные ответы. Какая группа исчерпала бюджет?",
    "В контроле клиент потратил ровно столько запросов, сколько разрешено. Нужна ли тревога?",
    "Сверьте requests и used по группам. Где среднее по магазину скрывает инцидент?",
    "Вычислите бюджет для 249 запросов. Что изменит ещё один медленный успешный ответ?",
    "Почему приложение вышло за бюджет при здоровом магазине? Какие ответы можно случайно учесть дважды?",
))

_register("tfplan", 3, (
    "Two plans for one order volume",
    "A Terraform change renames the order volume and upgrades storage. The reviewer held the release.",
    "Review both model plans. Reach tier two with the same volume, every order and an empty second plan.",
    "Compare actions under resource_changes. Follow previous_address and the volume ID across the rename.",
    "The control swaps the plans and adds a paid order just before the change. Track its checksum.",
    "Compare selected actions, final tier, data and next_plan. Would a successful apply be sufficient?",
    "Which review rule still works after the plan labels swap? Predict what is lost on replacement.",
    "Walk a reviewer through the rejected diff. What would you compare before changing a real storage resource?",
), (
    "Два плана для одного тома",
    "В Terraform переименовали том заказов и меняют класс хранения. Ревьюер остановил выпуск.",
    "Разберите оба учебных плана. Получите второй класс на прежнем томе, сохраните заказы и добейтесь пустого повторного плана.",
    "Сравните actions в resource_changes. Проследите previous_address и ID тома при переименовании.",
    "В контроле планы меняются местами, перед изменением приходит ещё одна оплата. Сверьте контрольные суммы.",
    "Сравните выбранные действия, класс тома, строки и next_plan. Достаточно ли успешного apply?",
    "Как выбрать план после смены букв? Предскажите последствия замены тома.",
    "Покажите опасное действие в отклонённом плане. Что сравнить перед изменением реального хранилища?",
))
