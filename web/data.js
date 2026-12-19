// Recorded synthetic checks. Regenerate with tests/samples.py.
const MATERIALS = {"LESSONS":{"receipt":[{"command":"http POST 8080/receipt '{\"id\":\"sample\"}'","en":["Measure the impact","Compare order IDs in the warehouse list. Two attempts may refer to a single purchase.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните номера заказов в списке warehouse. Две попытки могут относиться к одной покупке.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/receipt '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control retries after a second purchase. Check which order owns each receipt.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте повтор приходит после второй покупки. Сверьте каждую квитанцию с номером заказа.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare worker PIDs, the stored keys and the receipt returned to the buyer. What survived the interruption?","Start at POST /receipt and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сравните PID обработчиков, ключи записей и полученную квитанцию. Что сохранилось после прерывания?","Найдите POST /receipt и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat receipt.conf","en":["Plan a test","Which choice controls the lifetime of a record? Which one identifies a purchase? Predict what changes after a restart.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named receipt. Run check to measure your change."],"ru":["Спланируйте проверку","Какой параметр влияет на срок жизни записи? Какой определяет покупку? Предскажите результат перезапуска.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — receipt. Для проверки используйте check."]}],"billing":[{"command":"http POST 8080/billing '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the event list with charged. Find the event at the price boundary.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните события со списком charged. Найдите вызов на границе смены тарифа.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/billing '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","Both events now use the same route. Compare their IDs and the price applied to each.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Теперь оба события относятся к одному маршруту. Сопоставьте их номера и начисленные суммы.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Look at the minute and charge for each attempt. Did a charge occur twice or did a single charge use a different price?","Start at POST /billing and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сравните минуту и сумму по каждой попытке. Начисление прошло дважды или одно событие оценили по другой цене?","Найдите POST /billing и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat billing.conf","en":["Plan a test","Which two choices affect the number of charges and the cost per event? Predict the result for a late arrival.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named billing. Run check to measure your change."],"ru":["Спланируйте проверку","От чего зависят число начислений и цена события? Как на итог повлияет запоздавший вызов?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — billing. Для проверки используйте check."]}],"drain":[{"command":"http POST 8080/drain '{\"id\":\"sample\"}'","en":["Measure the impact","Compare accepted and completed. Find the order missing from the second list.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сопоставьте accepted и completed. Какого заказа нет во втором списке?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/drain '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control changes how long the old request takes. Follow both the retiring worker and the replacement.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте меняется длительность старого запроса. Проследите за обеими репликами.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Read the phases in order. Was the missing operation already running or assigned to a new worker?","Start at POST /drain and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Восстановите порядок событий. Пропавший заказ уже обрабатывался или его назначили новой реплике?","Найдите POST /drain и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat drain.conf","en":["Plan a test","Which policy governs work in progress? How does the router decide when to include the new replica?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named drain. Run check to measure your change."],"ru":["Спланируйте проверку","Что определяет судьбу начатых операций? Когда маршрутизатор включает новую реплику в работу?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — drain. Для проверки используйте check."]}],"backlog":[{"command":"http POST 8080/backlog '{\"id\":\"sample\"}'","en":["Measure the impact","Read the queue depths from left to right. At which point does incoming traffic stop?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Прочитайте глубину очереди слева направо. Когда перестают поступать новые задания?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/backlog '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","Compare the smaller burst with the previous run. Do the workers make progress while the producer is idle?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Сравните с меньшей нагрузкой. Работает ли обработчик, пока отправитель простаивает?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Match accepted IDs against completed IDs. Check for an acknowledgement without a corresponding delivery.","Start at POST /backlog and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сопоставьте принятые и доставленные ID. Есть ли подтверждение приёма без соответствующей доставки?","Найдите POST /backlog и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat backlog.conf","en":["Plan a test","Which controls govern consumption and admission? Predict the effect when every slot is occupied.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named backlog. Run check to measure your change."],"ru":["Спланируйте проверку","Какие параметры управляют обработкой и приёмом? Что произойдёт при заполнении всех мест?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — backlog. Для проверки используйте check."]}],"clients":[{"command":"http POST 8080/clients '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the hostname requested by each client with the names covered by the certificate.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните запрошенное имя узла с именами, на которые выдан сертификат.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/clients '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control includes an unlisted hostname and a different trust root. Which sessions should fail?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Контроль включает незаявленное имя и другой корневой сертификат. Какие соединения должны завершиться ошибкой?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Inspect path and name separately. Does the server offer a chain to an anchor this client trusts?","Start at POST /clients and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Изучите path и name отдельно. Доходит ли цепочка сервера до доверенного для клиента корня?","Найдите POST /clients и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat clients.conf","en":["Plan a test","Identify the setting that selects the certificate and the one that selects the chain. Which checks must stay enabled?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named clients. Run check to measure your change."],"ru":["Спланируйте проверку","От чего зависят имена в сертификате и состав цепочки? Какие проверки должны оставаться включёнными?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — clients. Для проверки используйте check."]}],"cutover":[{"command":"http POST 8080/cutover '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the destinations of a fresh connection and a reused connection at tick 3.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните адрес назначения нового и повторно использованного соединения на такте 3.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/cutover '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","A second client connects later. Does the destination eventually change even when no settings change?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Второй клиент подключается позже. Меняется ли адрес назначения со временем без правок конфигурации?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Read resolved and connected separately. How can two calls to the same name reach different versions?","Start at POST /cutover and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Прочитайте resolved и connected отдельно. Как два вызова по одному имени могут попасть на разные версии?","Найдите POST /cutover и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat cutover.conf","en":["Plan a test","Compare the lifetime of an address with the lifetime of a socket. Predict what happens to a request in flight.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named cutover. Run check to measure your change."],"ru":["Спланируйте проверку","Сравните время жизни адреса и сокета. Что произойдёт с запросом в работе?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — cutover. Для проверки используйте check."]}],"storage":[{"command":"http POST 8080/storage '{\"id\":\"sample\"}'","en":["Measure the impact","Compare free bytes, available file slots and the project allocation. Which counter stops changing?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните свободные байты, места для файлов и квоту проекта. Какой счётчик перестал меняться?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/storage '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control starts with fewer old files. Compare how many new files each attempt can create.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте меньше старых файлов. Сколько выгрузок удалось создать в каждом случае?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Read the first refusal and the counts before it. What still occupies slots after maintenance?","Start at POST /storage and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Найдите первый отказ и значения счётчиков перед ним. Какие файлы занимают место после обслуживания?","Найдите POST /storage и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat storage.conf","en":["Plan a test","Which setting limits this project? What evidence makes a file safe to remove? Work only through the simulated storage policy.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named storage. Run check to measure your change."],"ru":["Спланируйте проверку","Что ограничивает проект? Какие файлы можно освободить? Изменяйте только политику учебного хранилища.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — storage. Для проверки используйте check."]}],"writers":[{"command":"http POST 8080/writers '{\"id\":\"sample\"}'","en":["Measure the impact","Follow the two database connections. Compare the first lock conflict with the final commit state.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Проследите за двумя соединениями. Сопоставьте первый конфликт блокировок и итог транзакций.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/writers '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control starts the second write later. Compare the order of commits and conflicts.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте вторая запись начинается позже. Сравните порядок фиксации и конфликтов.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Which transaction was open when the other attempted to write? Was another attempt made after release?","Start at POST /writers and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Какая транзакция была открыта во время записи из другого соединения? Была ли попытка после освобождения ресурса?","Найдите POST /writers и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat writers.conf","en":["Plan a test","Predict the balance if the first writer gives up its transaction. When is a retry useful?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named writers. Run check to measure your change."],"ru":["Спланируйте проверку","Каким станет баланс при отказе от первой транзакции? Когда повтор полезен?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — writers. Для проверки используйте check."]}],"profile":[{"command":"http POST 8080/profile '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the version acknowledged on write with the first version returned to the author.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сопоставьте подтверждённую при записи версию с первой версией, которую прочитал автор.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/profile '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The replica catches up earlier. Compare the nodes serving the author and a different reader.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Реплика синхронизируется раньше. Сравните узлы, обслужившие автора и другого читателя.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Follow write, replay and read positions. Which position was visible at the time of each read?","Start at POST /profile and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проследите за позициями записи, репликации и чтения. Какие данные были доступны в момент чтения?","Найдите POST /profile и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat profile.conf","en":["Plan a test","What information would let the router choose a node for just one session? Consider other readers during lag.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named profile. Run check to measure your change."],"ru":["Спланируйте проверку","Какие сведения помогут выбрать узел только для этой сессии? Что увидят другие читатели во время задержки?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — profile. Для проверки используйте check."]}],"report":[{"command":"http POST 8080/report '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the tail of the durations with the reported p95. Read the status of the fastest response.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните наибольшие задержки с p95. Какой статус вернул самый быстрый запрос?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/report '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control changes the window size and failure count. Does the denominator still match the total traffic?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте меняются размер окна и число ошибок. Совпадает ли знаменатель с общим числом запросов?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Reconstruct how many durations reached the percentile calculation. Where did the missing measurements go?","Start at POST /report and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Восстановите число замеров для расчёта перцентиля. Что произошло с пропусками?","Найдите POST /report и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat report.conf","en":["Plan a test","Predict how a fast failure or a missing duration affects the rank. Which totals should be independent of that choice?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named report. Run check to measure your change."],"ru":["Спланируйте проверку","Как повлияет на ранг быстрый отказ или пропуск замера? Какие счётчики должны остаться независимыми от этого выбора?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — report. Для проверки используйте check."]}],"canary":[{"command":"http POST 8080/canary '{\"id\":\"sample\"}'","en":["Measure the impact","Compare failures in the candidate group with failures across the entire population.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните долю отказов в группе новой версии с долей отказов среди всех пользователей.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/canary '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control uses a healthy version with occasional errors. Which decision is appropriate now?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контрольном опыте версия работает с редкими ошибками. Какое решение уместно теперь?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Examine which calls made it into the denominator. How many clients failed before a status arrived?","Start at POST /canary and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проверьте, какие вызовы вошли в знаменатель. Сколько клиентов получили отказ до появления кода ответа?","Найдите POST /canary и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat canary.conf","en":["Plan a test","Which observations identify the affected group and which indicate a failure? Consider both timeouts and HTTP errors.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named canary. Run check to measure your change."],"ru":["Спланируйте проверку","Какие данные обозначают затронутую группу, а какие описывают отказ? Учтите и тайм-ауты, и ошибки HTTP.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — canary. Для проверки используйте check."]}],"rollback":[{"command":"http POST 8080/rollback '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the name submitted by the old client with what each version reads back.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сопоставьте имя, переданное старым клиентом, с тем, что читается через каждую версию.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/rollback '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control reverses the order of edits. Which independent field is at risk now?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Контрольный опыт меняет порядок правок. Какое независимое поле теперь под угрозой?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Trace each update from its original revision. Compare the fields sent with those actually written.","Start at POST /rollback and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проследите за исходной версией каждой правки. Сравните переданные и записанные поля.","Найдите POST /rollback и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat rollback.conf","en":["Plan a test","What should happen to a field absent from an older request? How should a delayed write handle a newer revision?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named rollback. Run check to measure your change."],"ru":["Спланируйте проверку","Как быть с полем, которого нет в старом запросе? Как должна обрабатываться запоздавшая запись поверх новой версии?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — rollback. Для проверки используйте check."]}],"storefront":[{"command":"http POST 8080/storefront '{\"id\":\"sample\"}'","en":["Measure the impact","Read the first three rows. Which two shops used the same cart ID?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните первые три строки. Какие магазины использовали один номер корзины?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/storefront '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","Bay now goes first. Does the wrong item follow the shop or the order of visits?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Теперь первым идёт Bay. Ошибка привязана к магазину или к порядку посещений?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Find the first wrong read in logs. Was the backend correct? Was this a hit?","Start at POST /storefront and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Найдите первое неверное чтение в logs. Куда направлен запрос? Было ли попадание в кеш?","Найдите POST /storefront и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat storefront.conf","en":["Plan a test","Predict the fourth and fifth items after the first shopper adds milk. Which read should reuse data?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named storefront. Run check to measure your change."],"ru":["Спланируйте проверку","Первый покупатель добавил молоко. Предскажите четвёртый и пятый ответы. Какой можно взять из кеша?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — storefront. Для проверки используйте check."]}],"blindspot":[{"command":"http POST 8080/blindspot '{\"id\":\"sample\"}'","en":["Measure the impact","Each row lists ingress requests, measured responses and errors. What does the first row actually cover?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","В строке число входящих запросов, измеренных ответов и ошибок. Что попало в первое измерение?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/blindspot '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control starts with a single gap. Compare it with the longer gap near the end.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В начале пропущена одна минута. Сравните с длинным разрывом ближе к концу.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare ingress, feed and measured for the same minute. Where does the count first change?","Start at POST /blindspot and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сопоставьте ingress, feed и measured за одну минуту. На каком шаге изменилось число запросов?","Найдите POST /blindspot и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat blindspot.conf","en":["Plan a test","Predict the page minutes for two bad windows, a recovery and a new failure.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named blindspot. Run check to measure your change."],"ru":["Спланируйте проверку","Предскажите минуты тревог для двух плохих окон, восстановления и нового сбоя.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — blindspot. Для проверки используйте check."]}],"digest":[{"command":"http POST 8080/digest '{\"id\":\"sample\"}'","en":["Measure the impact","Compare manual and scheduled. Which order IDs should appear in the morning shift?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните manual и scheduled. Какие номера заказов должны попасть в утреннюю смену?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/digest '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The two probe runs each retain just one part of the manual environment. Which one finds the orders?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В каждом запуске probe сохранено одно условие ручного запуска. В каком из них нашлись заказы?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Read cwd and SHIFT_ROOT in logs for each probe. What else changed between the two runs?","Start at POST /digest and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сверьте cwd и SHIFT_ROOT в logs для двух запусков probe. Что ещё изменилось?","Найдите POST /digest и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat digest.conf","en":["Plan a test","Predict the totals for am, am, pm. What would an empty environment change?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named digest. Run check to measure your change."],"ru":["Спланируйте проверку","Предскажите суммы для am, am, pm. Что изменится при пустом окружении?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — digest. Для проверки используйте check."]}],"flush":[{"command":"http POST 8080/flush '{\"id\":\"sample\"}'","en":["Measure the impact","Compare accepted and saved before looking at replay. Can a successful retry hide loss?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сначала сопоставьте accepted и saved. Может ли успешный повтор в replay скрыть потерю?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/flush '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The worker now stops at checkpoint instead of intake. Which IDs survived before replay?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Теперь процесс завершается на этапе checkpoint. Какие ID сохранились до повтора?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Follow pending, staged and committed in logs. What remained in memory at each stop?","Start at POST /flush and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проследите за pending, staged и committed в logs. Что оставалось в памяти при каждой остановке?","Найдите POST /flush и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat flush.conf","en":["Plan a test","Predict saved and replay after a stop with three accepted events and one late request.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named flush. Run check to measure your change."],"ru":["Спланируйте проверку","Предскажите saved и replay для трёх принятых событий и одного опоздавшего запроса.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — flush. Для проверки используйте check."]}],"slowquery":[{"command":"http POST 8080/slowquery '{\"id\":\"sample\"}'","en":["Measure the impact","Read the SQLite plan and compare the IDs before and after the write.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Прочитайте план SQLite и сравните номера строк до и после записи.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/slowquery '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","Change the reference. Does the second region use a different access path?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Смените регион. Изменился ли путь поиска для другого номера заявки?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Find the column and the expression SQLite compares. Which values differ only by case?","Start at POST /slowquery and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Найдите столбец и выражение в условии. Какие значения отличаются только регистром?","Найдите POST /slowquery и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat slowquery.conf","en":["Plan a test","Predict what a limit would do to customers who share a reference. Check the plan and all returned IDs.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named slowquery. Run check to measure your change."],"ru":["Спланируйте проверку","Что потеряет второй клиент при ограничении выборки? Проверьте и план, и все найденные строки.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — slowquery. Для проверки используйте check."]}],"regression":[{"command":"http POST 8080/regression '{\"id\":\"sample\"}'","en":["Measure the impact","Count probes. Cross out builds ruled out by each successful or failed run.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Посчитайте пробы. После каждой отметьте версии, которые уже можно исключить.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/regression '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control rechecks the reported versions. Could the first failure be earlier?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Контроль повторно проверяет версии из отчёта. Мог ли сбой появиться раньше?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Trace the interval. Try individual builds by adding a numeric build field to the POST body.","Start at POST /regression and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проследите границы интервала. Чтобы проверить отдельную версию, добавьте в тело POST числовое поле build.","Найдите POST /regression и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat regression.conf","en":["Plan a test","Choose an ordered list of probes. Builds outside the remaining interval are skipped. Verify the two neighbours on the control.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named regression. Run check to measure your change."],"ru":["Спланируйте проверку","Задайте порядок проб. Версии за пределами оставшегося интервала пропускаются. Сверьте соседей на контроле.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — regression. Для проверки используйте check."]}],"artifact":[{"command":"http POST 8080/artifact '{\"id\":\"sample\"}'","en":["Measure the impact","Compare the two revisions and their SHA-256 digests.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните версии и контрольные суммы SHA-256 проверенного и запущенного файлов.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/artifact '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","What stayed active after the second candidate failed its smoke test?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Какая версия осталась активной после ошибки запуска второго кандидата?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Follow the tested revision through selection, cache lookup and promotion.","Start at POST /artifact and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проследите путь версии через выбор файла, чтение кэша и выпуск.","Найдите POST /artifact и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat artifact.conf","en":["Plan a test","Predict which revision a warm cache returns when a new upload arrives. Recheck both environments.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named artifact. Run check to measure your change."],"ru":["Спланируйте проверку","Предскажите результат при прогретом кэше и новой загрузке. Снова проверьте оба окружения.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — artifact. Для проверки используйте check."]}],"pipeline":[{"command":"http POST 8080/pipeline '{\"id\":\"sample\"}'","en":["Measure the impact","Read each timeline row as job, runner, start and finish. Locate idle time.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Строка графика показывает задачу, исполнителя, начало и конец. Найдите простой.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/pipeline '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The second run changes the lockfile. Compare the installed version and elapsed ticks.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Во втором запуске поменялся файл зависимостей. Сверьте версию и длительность.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Which tasks depend on compilation? What happens on a cache hit?","Start at POST /pipeline and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Какие задачи ждут компиляцию? Что меняет попадание в кэш?","Найдите POST /pipeline и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat pipeline.conf","en":["Plan a test","Try moving independent checks onto separate runners. Predict what a failed smoke test should block.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named pipeline. Run check to measure your change."],"ru":["Спланируйте проверку","Разнесите независимые проверки по исполнителям. Что должен остановить упавший smoke-тест?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — pipeline. Для проверки используйте check."]}],"backup":[{"command":"http POST 8080/backup '{\"id\":\"sample\"}'","en":["Measure the impact","Compare confirmed IDs with the restored rows, including the middle of the sequence.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните подтверждённые операции и восстановленные строки, включая середину списка.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/backup '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","A second shift has an extra payment. Which records are duplicated in the journal?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Во второй смене на один платёж больше. Какие записи повторяются в журнале?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Check the range covered by the snapshot. Does its highest sequence number prove continuity?","Start at POST /backup and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Проверьте диапазон снимка. Гарантирует ли последний номер отсутствие пропусков?","Найдите POST /backup и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat backup.conf","en":["Plan a test","Compare replay after a watermark with a merge by ID. Choose where the restored file should go.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named backup. Run check to measure your change."],"ru":["Спланируйте проверку","Сравните догрузку после последнего номера и объединение по ID. Выберите место для результата.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — backup. Для проверки используйте check."]}],"zombies":[{"command":"http POST 8080/zombies '{\"id\":\"sample\"}'","en":["Measure the impact","Compare started jobs, exit codes and states just before the safety cleanup.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сверьте число запусков, коды выхода и состояния перед страховочной уборкой.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/zombies '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","One extra worker exits. How does the number of uncollected children change?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В партии на один процесс больше. Как изменилось число несобранных статусов?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Find the parent and compare its wait results with the final cleanup count.","Start at POST /zombies and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Найдите родителя и сравните его результат с числом процессов, убранных после замера.","Найдите POST /zombies и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat zombies.conf","en":["Plan a test","Predict how many statuses the parent reads per batch and how it treats a nonzero exit.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named zombies. Run check to measure your change."],"ru":["Спланируйте проверку","Сколько статусов читает родитель за партию? Что он делает с ненулевым кодом?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — zombies. Для проверки используйте check."]}],"starvation":[{"command":"http POST 8080/starvation '{\"id\":\"sample\"}'","en":["Measure the impact","Read each completion as queue, sequence, arrival and start. Compute the wait.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","В строке результата указаны очередь, номер, время поступления и старта. Посчитайте ожидание.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/starvation '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The second batch is larger and API arrivals move apart. Does waiting grow?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","Во втором запуске экспорт длиннее, а запросы приходят реже. Как меняется ожидание?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Track the next worker slot when both queues have pending tasks.","Start at POST /starvation and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Кому достаётся следующий такт, когда заняты обе очереди?","Найдите POST /starvation и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat starvation.conf","en":["Plan a test","Which policy bounds waiting without discarding the backlog? Check completion order and counts.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named starvation. Run check to measure your change."],"ru":["Спланируйте проверку","Как ограничить ожидание без сброса накопленных работ? Сверьте порядок и число завершений.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — starvation. Для проверки используйте check."]}],"oom":[{"command":"http POST 8080/oom '{\"id\":\"sample\"}'","en":["Measure the impact","Read history in time order. Map the first nonzero victim PID to initial_pids.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Читайте history по времени. Сопоставьте первый ненулевой PID жертвы с initial_pids.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/oom '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The roles swap in the control. Which process had the larger peak, and which disappeared first?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контроле роли меняются местами. У кого был самый большой пик и кто исчез первым?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare each kill with the next PID and the drop in memory a second later.","Start at POST /oom and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сопоставьте завершения с новыми PID и падением памяти через секунду.","Найдите POST /oom и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat oom.conf","en":["Plan a test","Predict what replay_mib and the job list will show if oversized jobs disappear.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named oom. Run check to measure your change."],"ru":["Спланируйте проверку","Что покажут replay_mib и список заданий, если пропустить тяжёлые накладные?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — oom. Для проверки используйте check."]}],"readonly":[{"command":"http POST 8080/readonly '{\"id\":\"sample\"}'","en":["Measure the impact","Read errno next to mount mode, free blocks, remaining quota and writer permission.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сверьте errno с режимом тома, свободными блоками, остатком квоты и правом записи.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/readonly '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control has two other causes. When can free blocks coexist with a rejected write?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контроле ещё две причины. Когда запись запрещена даже при наличии свободных блоков?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare each write error with its retry. Check readback for both the old and new order.","Start at POST /readonly and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сопоставьте каждую ошибку с повтором. Найдите старый и новый заказы в readback.","Найдите POST /readonly и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat readonly.conf","en":["Plan a test","Which layer should change on each target? Which apparent repair would erase the archive?","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named readonly. Run check to measure your change."],"ru":["Спланируйте проверку","Какой параметр надо изменить на каждом томе? При каком ремонте исчезнет архив?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — readonly. Для проверки используйте check."]}],"slo":[{"command":"http POST 8080/slo '{\"id\":\"sample\"}'","en":["Measure the impact","Each row lists requests, failures and slow successes. Which group spent its budget?","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","В каждой строке идут запросы, ошибки и медленные успешные ответы. Какая группа исчерпала бюджет?","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/slo '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","In the control a client is exactly at its whole-request allowance. Should the pager ring?","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контроле клиент потратил ровно столько запросов, сколько разрешено. Нужна ли тревога?","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare requests and used per group. Where does averaging across clients hide the incident?","Start at POST /slo and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сверьте requests и used по группам. Где среднее по магазину скрывает инцидент?","Найдите POST /slo и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat slo.conf","en":["Plan a test","Calculate the allowance for 249 requests. Predict the result of one more slow success.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named slo. Run check to measure your change."],"ru":["Спланируйте проверку","Вычислите бюджет для 249 запросов. Что изменит ещё один медленный успешный ответ?","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — slo. Для проверки используйте check."]}],"tfplan":[{"command":"http POST 8080/tfplan '{\"id\":\"sample\"}'","en":["Measure the impact","Compare actions under resource_changes. Follow previous_address and the volume ID across the rename.","The HTTP status describes this experiment. Which field shows the outcome for the customer?"],"ru":["Оцените последствия","Сравните actions в resource_changes. Проследите previous_address и ID тома при переименовании.","Код HTTP относится к самому эксперименту. Какое поле показывает результат для клиента?"]},{"command":"http POST 8080/tfplan '{\"id\":\"contrast\",\"trial\":\"control\"}'","en":["Try a control","The control swaps the plans and adds a paid order just before the change. Track its checksum.","Compare sample with contrast. Both requests use the same running configuration."],"ru":["Сравните с контролем","В контроле планы меняются местами, перед изменением приходит ещё одна оплата. Сверьте контрольные суммы.","Сопоставьте sample и contrast. Настройки сервиса между запросами не менялись."]},{"command":"logs","en":["Follow the events","Compare selected actions, final tier, data and next_plan. Would a successful apply be sufficient?","Start at POST /tfplan and match the nearby lines to sample or contrast by id."],"ru":["Изучите события","Сравните выбранные действия, класс тома, строки и next_plan. Достаточно ли успешного apply?","Найдите POST /tfplan и определите по id, к какому запросу относятся соседние строки."]},{"command":"cat tfplan.conf","en":["Plan a test","Which review rule still works after the plan labels swap? Predict what is lost on replacement.","Lines beginning with # explain the options. Use guide for editing tools and the reload syntax. The process is named tfplan. Run check to measure your change."],"ru":["Спланируйте проверку","Как выбрать план после смены букв? Предскажите последствия замены тома.","Строки с # поясняют варианты. Команда guide подскажет, как править файл и применять настройки. Имя процесса — tfplan. Для проверки используйте check."]}],"inference":[{"command":"http POST 8080/inference '{\"id\":\"trial\"}'","en":["Read the inference trace","Compare calls, input tokens and total latency.","Is this the price of one call or the whole ticket?"],"ru":["Изучите трассировку инференса","Сравните число вызовов, входные токены и суммарную задержку.","Указана стоимость вызова или всей заявки?"]},{"command":"http 8080/inference","en":["Check the pricing rule","Estimate the charge for one request using the formula. Timings are simulated.","Which terms repeat on every call?"],"ru":["Изучите тариф","Оцените стоимость запроса по формуле. Время в задании расчётное.","Какие слагаемые повторяются при каждом вызове?"]},{"command":"logs","en":["Inspect a replay","Find the token counts and the source identifier in the replay log.","Would the summary still be verifiable with fewer tokens?"],"ru":["Сравните повторы","Найдите в журнале число токенов и идентификатор источника.","Можно ли проверить вывод при меньшем числе токенов?"]},{"command":"cat inference.conf","en":["Identify cost drivers","Relate the settings to call count and evidence size.","Which input must remain available when the request grows?"],"ru":["Определите, на что уходит бюджет","Свяжите настройки с числом обращений и объёмом контекста.","Какие данные нужны даже при большой нагрузке?"]}],"evals":[{"command":"http POST 8080/evals '{\"id\":\"trial\"}'","en":["Examine the release decision","Compare rows with the reported scores and release decision.","Can the whole batch look healthy while one language fails?"],"ru":["Изучите решение о релизе","Сопоставьте строки rows с оценками scores и решением release.","Может ли средняя оценка скрыть провал в одном языке?"]},{"command":"http 8080/evals","en":["Read the evaluation contract","Identify the sample key and denominator.","Does the same example count twice?"],"ru":["Прочитайте критерии оценки","Определите ключ примера и знаменатель для расчёта доли.","Имеет ли значение повтор одного и того же примера?"]},{"command":"logs","en":["Recount the sample","Compare scores in the log with the distinct observations in the response.","How much evidence supports each language?"],"ru":["Пересчитайте примеры","Сравните оценки в журнале с уникальными наблюдениями в ответе.","Сколько отдельных примеров есть для каждого языка?"]},{"command":"cat evals.conf","en":["Inspect the release policy","Trace how the evaluation policy forms its groups.","What should happen exactly at the threshold?"],"ru":["Изучите правила выпуска","Разберитесь, как политика оценки формирует группы.","Что должно произойти точно на границе допуска?"]}],"copilot":[{"command":"http POST 8080/copilot '{\"id\":\"trial\"}'","en":["Inspect the suggestion","Compare the runbook status, observations and decision.","What proof supports this proposal?"],"ru":["Изучите рекомендацию","Сравните статус инструкции, наблюдения и решение.","Чем подтверждается рекомендация?"]},{"command":"http 8080/copilot","en":["Map the decision rules","Read the supported cases and required safeguards.","When does review make sense?"],"ru":["Изучите правила принятия решений","Прочитайте условия проверки и требования к рекомендациям.","Когда предложение можно отправить на согласование?"]},{"command":"logs","en":["Follow the evidence","Find the latest proposal in the replay log. Separate evidence quality from permission.","Does a recent source mean the diagnosis fits this incident?"],"ru":["Проверьте основания","Найдите последний совет в журнале. Оцените отдельно подтверждение и полномочия.","Означает ли свежая инструкция, что диагноз подходит?"]},{"command":"cat copilot.conf","en":["Check the policy","Compare the source, evidence and change controls with the observed decision.","Can a blanket ban hide a useful diagnostic?"],"ru":["Сверьте политику","Сопоставьте правила выбора источника, обоснования и согласования с решением.","Что полезного можно потерять, запретив все советы?"]}],"modelgate":[{"command":"http POST 8080/modelgate '{\"id\":\"trial\"}'","en":["Inspect the canary","Compare baseline and candidate within each language. Then look at decision and active.","How can 7/8 hide a loss?"],"ru":["Изучите пробный релиз","Сравните baseline и candidate отдельно для каждого языка. Сверьте результат с decision и active.","Как общая оценка 7 из 8 может скрыть регрессию?"]},{"command":"http 8080/modelgate","en":["Separate the signals","Read the slice format and available states. Try the first request with state set to quality, then cost.","What would a change in just one signal tell you?"],"ru":["Разделите сигналы","Найдите формат slices и список states. Повторите первый запрос с полем state сначала для quality, затем для cost.","О чём говорит изменение только одного показателя?"]},{"command":"logs","en":["Follow the switch","Compare the active version with completed and pending counts. Use phases to follow one replay.","Who finishes requests that were waiting at the switch?"],"ru":["Проследите переключение","Сравните активную версию с числами completed и pending. Проследите один запуск по этапам phases.","Кто завершит запросы, которые ждали в очереди при переключении?"]},{"command":"cat modelgate.conf","en":["Read the release policy","Trace how the controller groups samples, compares scores and handles the waiting requests.","What else should you check before trusting a rollback?"],"ru":["Прочитайте правила выпуска","Проверьте, как контроллер группирует примеры, сравнивает оценки и обрабатывает очередь.","Что ещё стоит проверить, прежде чем считать откат успешным?"]}]},"RU":{"receipt":{"title":"Две отправки после перезапуска","impact":"Покупатель повторяет запрос после потери ответа. На склад поступают две заявки на один заказ.","goal":"Сохраните одну отправку и исходную квитанцию после перезапуска обработчика. Второй заказ того же товара должен уйти отдельно.","probe":"http POST 8080/receipt '{\"id\":\"sample\"}'","hints":["В контрольном опыте повтор приходит после второй покупки. Сверьте каждую квитанцию с номером заказа.","Сравните PID обработчиков, ключи записей и полученную квитанцию. Что сохранилось после прерывания?","Какой параметр влияет на срок жизни записи? Какой определяет покупку? Предскажите результат перезапуска."],"review":"Как вы отличили потерю ответа от потери отправки? Какой сбой может уничтожить и журнал?"},"billing":{"title":"Завышенный счёт за API","impact":"При воспроизведении двух платных вызовов итоговая сумма равна восьми центам вместо шести.","goal":"Учтите каждое событие один раз по тарифу на момент вызова. С 60-й минуты цена растёт с 2 до 4 центов. Разные вызовы одного API оплачиваются отдельно.","probe":"http POST 8080/billing '{\"id\":\"sample\"}'","hints":["Теперь оба события относятся к одному маршруту. Сопоставьте их номера и начисленные суммы.","Сравните минуту и сумму по каждой попытке. Начисление прошло дважды или одно событие оценили по другой цене?","От чего зависят число начислений и цена события? Как на итог повлияет запоздавший вызов?"],"review":"Как две разные ошибки могут дать одну и ту же сумму? Какие записи нужны для сверки?"},"drain":{"title":"Заказы зависают во время обновления","impact":"При воспроизведении релиза один заказ теряется во время замены обработчика.","goal":"Завершите все принятые заказы. Направляйте запросы на новую реплику только после прогрева и обязательно верните её в работу.","probe":"http POST 8080/drain '{\"id\":\"sample\"}'","hints":["В контрольном опыте меняется длительность старого запроса. Проследите за обеими репликами.","Восстановите порядок событий. Пропавший заказ уже обрабатывался или его назначили новой реплике?","Что определяет судьбу начатых операций? Когда маршрутизатор включает новую реплику в работу?"],"review":"Как проверить готовность обработчика к трафику? Чем ограничить ожидание, если операция никогда не завершится?"},"backlog":{"title":"Очередь не разгружается","impact":"После всплеска запросов обработчик перестаёт разбирать очередь. В модели время идёт фиксированными шагами.","goal":"Разгрузите очередь после двух пиков. Доставьте каждый принятый ID один раз. В работе не более четырёх заданий. Допустим явный отказ с просьбой повторить запрос.","probe":"http POST 8080/backlog '{\"id\":\"sample\"}'","hints":["Сравните с меньшей нагрузкой. Работает ли обработчик, пока отправитель простаивает?","Сопоставьте принятые и доставленные ID. Есть ли подтверждение приёма без соответствующей доставки?","Какие параметры управляют обработкой и приёмом? Что произойдёт при заполнении всех мест?"],"review":"Как отличить разгруженную очередь от потерянной пачки? Как отправитель узнаёт о необходимости повтора?"},"clients":{"title":"Старые клиенты не подключаются","impact":"Старое приложение не открывает магазин. Локальная модель TLS сопоставляет цепочку доверия и имя узла.","goal":"Обеспечьте подключение обоих клиентов со своими именами и хранилищами доверия. Отклоняйте неизвестное имя и посторонний корневой сертификат.","probe":"http POST 8080/clients '{\"id\":\"sample\"}'","hints":["Контроль включает незаявленное имя и другой корневой сертификат. Какие соединения должны завершиться ошибкой?","Изучите path и name отдельно. Доходит ли цепочка сервера до доверенного для клиента корня?","От чего зависят имена в сертификате и состав цепочки? Какие проверки должны оставаться включёнными?"],"review":"По чему можно исключить несовпадение имени? Что вы проверите при настоящем TLS-соединении?"},"cutover":{"title":"Трафик попадает на старую версию","impact":"После миграции запросы всё ещё приходят на прежний сервис. Модель учитывает кеш адресов и пул соединений.","goal":"С такта 3 направляйте все новые вызовы на green. Запрос, начатый на blue до переключения, должен завершиться.","probe":"http POST 8080/cutover '{\"id\":\"sample\"}'","hints":["Второй клиент подключается позже. Меняется ли адрес назначения со временем без правок конфигурации?","Прочитайте resolved и connected отдельно. Как два вызова по одному имени могут попасть на разные версии?","Сравните время жизни адреса и сокета. Что произойдёт с запросом в работе?"],"review":"Как отличить устаревший адрес от повторного использования соединения? Что произойдёт с большой загрузкой при резком переключении?"},"storage":{"title":"Свободное место есть, запись не проходит","impact":"Не удаётся создать три новых файла выгрузки. Во временном каталоге действует модель тома на восемь файлов с отдельной квотой проекта.","goal":"Запишите три выгрузки, сохраните без изменений два ожидающих файла. Освобождать можно только подтверждённые записи. Лимит тома — восемь файлов.","probe":"http POST 8080/storage '{\"id\":\"sample\"}'","hints":["В контрольном опыте меньше старых файлов. Сколько выгрузок удалось создать в каждом случае?","Найдите первый отказ и значения счётчиков перед ним. Какие файлы занимают место после обслуживания?","Что ограничивает проект? Какие файлы можно освободить? Изменяйте только политику учебного хранилища."],"review":"Как в Linux отличить исчерпание числа файлов от квоты на байты? Какие файлы должны остаться доступными?"},"writers":{"title":"Параллельная запись зависает","impact":"Два соединения SQLite меняют один счёт. Второму не удаётся зафиксировать изменение.","goal":"Зафиксируйте каждое начисление ровно один раз. Сохраните обе суммы, завершите первую транзакцию и разрешите следующую запись.","probe":"http POST 8080/writers '{\"id\":\"sample\"}'","hints":["В контрольном опыте вторая запись начинается позже. Сравните порядок фиксации и конфликтов.","Какая транзакция была открыта во время записи из другого соединения? Была ли попытка после освобождения ресурса?","Каким станет баланс при отказе от первой транзакции? Когда повтор полезен?"],"review":"Как вы подтвердили сохранность обоих начислений? Как изменится разбор для базы с блокировками на уровне строк?"},"profile":{"title":"Изменения профиля пропадают","impact":"Сразу после сохранения пользователю видна старая версия профиля. В модели есть основной узел и отстающая реплика.","goal":"Сразу покажите автору его последние изменения. Обслуживайте остальные чтения и запросы после синхронизации с реплики.","probe":"http POST 8080/profile '{\"id\":\"sample\"}'","hints":["Реплика синхронизируется раньше. Сравните узлы, обслужившие автора и другого читателя.","Проследите за позициями записи, репликации и чтения. Какие данные были доступны в момент чтения?","Какие сведения помогут выбрать узел только для этой сессии? Что увидят другие читатели во время задержки?"],"review":"Как вы установили, что зафиксированная запись была временно не видна? Чем обойдётся чтение только с основного узла?"},"report":{"title":"Жалоб больше, а задержка ниже","impact":"Панель показывает улучшение p95 на фоне роста числа ошибок у клиентов. Каждый опыт создаёт синтетическое окно запросов.","goal":"Вычислите p95 методом ближайшего ранга для успешных запросов с измеренной длительностью. Покажите долю ошибок среди всех запросов и число пропусков.","probe":"http POST 8080/report '{\"id\":\"sample\"}'","hints":["В контрольном опыте меняются размер окна и число ошибок. Совпадает ли знаменатель с общим числом запросов?","Восстановите число замеров для расчёта перцентиля. Что произошло с пропусками?","Как повлияет на ранг быстрый отказ или пропуск замера? Какие счётчики должны остаться независимыми от этого выбора?"],"review":"Почему p95 может улучшиться во время сбоя? Что значит нулевое значение при пустой выборке?"},"canary":{"title":"Релиз ухудшает работу части пользователей","impact":"Модель выпуска продолжает развёртывание версии, хотя её пользователи жалуются на тайм-ауты.","goal":"Остановите выпуск при доле отказов новой версии от 5%, включая тайм-ауты. Сохраните стабильную версию в работе. Исправная сборка должна пройти.","probe":"http POST 8080/canary '{\"id\":\"sample\"}'","hints":["В контрольном опыте версия работает с редкими ошибками. Какое решение уместно теперь?","Проверьте, какие вызовы вошли в знаменатель. Сколько клиентов получили отказ до появления кода ответа?","Какие данные обозначают затронутую группу, а какие описывают отказ? Учтите и тайм-ауты, и ошибки HTTP."],"review":"Что скрывает среднее при выпуске на небольшую аудиторию? Зачем может понадобиться более крупная выборка?"},"rollback":{"title":"После отката теряются изменения","impact":"После отката пропадают правки из старого клиента. В модели чередуются обновления двух версий схемы.","goal":"Обе версии API должны читать каждое сохранённое имя. При одновременных обновлениях и откате сохраните настройки другого клиента.","probe":"http POST 8080/rollback '{\"id\":\"sample\"}'","hints":["Контрольный опыт меняет порядок правок. Какое независимое поле теперь под угрозой?","Проследите за исходной версией каждой правки. Сравните переданные и записанные поля.","Как быть с полем, которого нет в старом запросе? Как должна обрабатываться запоздавшая запись поверх новой версии?"],"review":"Как проверить совместимость при настоящем откате? Какая запоздавшая запись способна стереть чужое изменение?"},"storefront":{"title":"Чужая корзина","impact":"Оба магазина отвечают 200. Покупатель Bay видит чай из Hill вместо груш.","goal":"Разделите корзины при любом порядке посещений и после правки. Неизвестный магазин не получает данных. Сохраните два попадания в кеш за опыт.","probe":"http POST 8080/storefront '{\"id\":\"sample\"}'","hints":["Теперь первым идёт Bay. Ошибка привязана к магазину или к порядку посещений?","Найдите первое неверное чтение в logs. Куда направлен запрос? Было ли попадание в кеш?","Первый покупатель добавил молоко. Предскажите четвёртый и пятый ответы. Какой можно взять из кеша?"],"review":"Почему отключение кеша может скрыть симптом? Как отличить старую версию корзины от чужой?"},"blindspot":{"title":"График замолчал","impact":"Заказы по-прежнему падают, а на графике больше нет ошибок.","goal":"Учтите ошибки. Поднимайте одну тревогу при сбое или двух пропусках подряд. Пропустите одиночный разрыв и заметьте новый сбой после восстановления.","probe":"http POST 8080/blindspot '{\"id\":\"sample\"}'","hints":["В начале пропущена одна минута. Сравните с длинным разрывом ближе к концу.","Сопоставьте ingress, feed и measured за одну минуту. На каком шаге изменилось число запросов?","Предскажите минуты тревог для двух плохих окон, восстановления и нового сбоя."],"review":"Как нулевая доля ошибок может совпасть с полным отказом? Какой независимый счётчик вы бы оставили?"},"digest":{"title":"Пропала сводка за смену","impact":"Вручную заказы попадают в сводку. По расписанию приходит пустой отчёт.","goal":"Получите итоги обеих смен в чистом процессе. При повторе учтите каждый заказ один раз и сохраните исходный журнал.","probe":"http POST 8080/digest '{\"id\":\"sample\"}'","hints":["В каждом запуске probe сохранено одно условие ручного запуска. В каком из них нашлись заказы?","Сверьте cwd и SHIFT_ROOT в logs для двух запусков probe. Что ещё изменилось?","Предскажите суммы для am, am, pm. Что изменится при пустом окружении?"],"review":"Какие зависимости от каталога и окружения скрывал ручной запуск? Как вы исключили дубли?"},"flush":{"title":"Потеря при остановке","impact":"Перед обновлением обработчик подтвердил три события. После остановки их нет в журнале.","goal":"Сохраните три ID в обеих точках остановки. Закройте приём на время завершения и повторите доставку в новом процессе без дублей.","probe":"http POST 8080/flush '{\"id\":\"sample\"}'","hints":["Теперь процесс завершается на этапе checkpoint. Какие ID сохранились до повтора?","Проследите за pending, staged и committed в logs. Что оставалось в памяти при каждой остановке?","Предскажите saved и replay для трёх принятых событий и одного опоздавшего запроса."],"review":"Когда безопасно подтвердить приём при штатной остановке? Чего ещё потребует аварийное завершение?"},"slowquery":{"title":"Поиск читает всю таблицу","impact":"С ростом архива поиск заказа замедлился. У разных клиентов бывает одинаковый номер заявки.","goal":"Добейтесь поиска по индексу с учётом регистра. Верните оба совпадения и найдите третий заказ сразу после записи.","probe":"http POST 8080/slowquery '{\"id\":\"sample\"}'","hints":["Смените регион. Изменился ли путь поиска для другого номера заявки?","Найдите столбец и выражение в условии. Какие значения отличаются только регистром?","Что потеряет второй клиент при ограничении выборки? Проверьте и план, и все найденные строки."],"review":"Индекс должен подходить к выражению в запросе. Проверка после вставки ловит потерянные совпадения и ошибки регистра."},"regression":{"title":"Какая сборка сломала оплату","impact":"Первая сборка прошла проверку, двенадцатая упала. За это время появилась одна регрессия.","goal":"За четыре сравнения или меньше докажите последнюю исправную и первую сбойную сборки. Запишите порядок и отчёт о паре.","probe":"http POST 8080/regression '{\"id\":\"sample\"}'","hints":["Контроль повторно проверяет версии из отчёта. Мог ли сбой появиться раньше?","Проследите границы интервала. Чтобы проверить отдельную версию, добавьте в тело POST числовое поле build.","Задайте порядок проб. Версии за пределами оставшегося интервала пропускаются. Сверьте соседей на контроле."],"review":"Каждой пробой можно делить оставшийся интервал пополам. Чтобы установить начало сбоя, нужно подтвердить и предыдущую рабочую версию."},"artifact":{"title":"CI зелёный, в проде другая сборка","impact":"Выпуск прошёл CI, но в проде запущен другой файл. На тестовом стенде уже следующая версия.","goal":"Выпустите проверенный файл, сохраните сборку на стенде и остановите кандидата с проваленным smoke-тестом.","probe":"http POST 8080/artifact '{\"id\":\"sample\"}'","hints":["Какая версия осталась активной после ошибки запуска второго кандидата?","Проследите путь версии через выбор файла, чтение кэша и выпуск.","Предскажите результат при прогретом кэше и новой загрузке. Снова проверьте оба окружения."],"review":"Подвижная метка и общий кэш могут подменить сборку. Сверять файл нужно и после запуска в проде."},"pipeline":{"title":"Сборка не успевает к выпуску","impact":"На выпуск есть одиннадцать тактов и два исполнителя.","goal":"Уложитесь в 11 тактов модели с lint, unit и smoke. Остановите плохой выпуск и обновите изменившиеся зависимости.","probe":"http POST 8080/pipeline '{\"id\":\"sample\"}'","hints":["Во втором запуске поменялся файл зависимостей. Сверьте версию и длительность.","Какие задачи ждут компиляцию? Что меняет попадание в кэш?","Разнесите независимые проверки по исполнителям. Что должен остановить упавший smoke-тест?"],"review":"Параллельные проверки сокращают критический путь. Для безопасного выпуска важны и свежий кэш, и право каждой проверки остановить выпуск."},"backup":{"title":"Архив открывается, платежи пропали","impact":"ZIP проходит проверку целостности. После восстановления бухгалтерия не находит подтверждённый платёж.","goal":"Восстановите каждую подтверждённую операцию один раз в отдельном каталоге. Сохраните исходный ZIP без изменений.","probe":"http POST 8080/backup '{\"id\":\"sample\"}'","hints":["Во второй смене на один платёж больше. Какие записи повторяются в журнале?","Проверьте диапазон снимка. Гарантирует ли последний номер отсутствие пропусков?","Сравните догрузку после последнего номера и объединение по ID. Выберите место для результата."],"review":"Даже исправный архив может содержать пропуск. Перед переключением нужно сверить номера, суммы и повторы с независимым журналом."},"zombies":{"title":"Задачи завершились, места заняты","impact":"Короткие задачи закончились, но занимают места в таблице процессов. Диспетчер должен сообщать и об ошибках.","goal":"Соберите статусы всех процессов в двух партиях. Сохраните код выхода неудачной задачи.","probe":"http POST 8080/zombies '{\"id\":\"sample\"}'","hints":["В партии на один процесс больше. Как изменилось число несобранных статусов?","Найдите родителя и сравните его результат с числом процессов, убранных после замера.","Сколько статусов читает родитель за партию? Что он делает с ненулевым кодом?"],"review":"Родитель должен дождаться каждого потомка и сохранить ошибки. После замера лаборатория сама собирает оставшиеся статусы."},"starvation":{"title":"Экспорт вытеснил запросы API","impact":"Экспорт продолжает работать, а пользователи ждут за всей очередью фоновых задач.","goal":"Ограничьте ожидание обоих запросов одним тактом. На одном исполнителе модели выполните все задачи по порядку, без потерь.","probe":"http POST 8080/starvation '{\"id\":\"sample\"}'","hints":["Во втором запуске экспорт длиннее, а запросы приходят реже. Как меняется ожидание?","Кому достаётся следующий такт, когда заняты обе очереди?","Как ограничить ожидание без сброса накопленных работ? Сверьте порядок и число завершений."],"review":"Чередование очередей сокращает ожидание редких запросов. Пропущенные задания видны при сверке входа и завершений."},"oom":{"title":"Кто упал первым?","impact":"В посылках не хватает накладных. Оба воркера снова работают, память в норме.","goal":"Найдите первую жертву OOM в каждом повторе. Уложитесь в 128 МиБ и обработайте все шесть заданий.","probe":"http POST 8080/oom '{\"id\":\"sample\"}'","hints":["В контроле роли меняются местами. У кого был самый большой пик и кто исчез первым?","Сопоставьте завершения с новыми PID и падением памяти через секунду.","Что покажут replay_mib и список заданий, если пропустить тяжёлые накладные?"],"review":"Почему последняя точка скрывала аварию? Чем подтвердить, что все накладные напечатаны?"},"readonly":{"title":"Выгрузки замерли после обслуживания","impact":"Бухгалтер видит старые заказы, но свежая выгрузка не записывается на два тома.","goal":"В модели томов восстановите запись во всех четырёх случаях. Сохраните оплаченные заказы и доступ только для команды.","probe":"http POST 8080/readonly '{\"id\":\"sample\"}'","hints":["В контроле ещё две причины. Когда запись запрещена даже при наличии свободных блоков?","Сопоставьте каждую ошибку с повтором. Найдите старый и новый заказы в readback.","Какой параметр надо изменить на каждом томе? При каком ремонте исчезнет архив?"],"review":"Объясните четыре отказа. Зачем проверять состояние устройства до перемонтирования реального тома?"},"slo":{"title":"Приложение тормозит, на графике всё хорошо","impact":"Общий показатель магазина в норме. Клиенты уходят с оформления заказа в приложении, дежурный не получает сигнал.","goal":"По каждому клиенту 99% запросов должны быть успешны за 400 мс. Считайте бюджет в целых запросах и вызывайте дежурного при превышении.","probe":"http POST 8080/slo '{\"id\":\"sample\"}'","hints":["В контроле клиент потратил ровно столько запросов, сколько разрешено. Нужна ли тревога?","Сверьте requests и used по группам. Где среднее по магазину скрывает инцидент?","Вычислите бюджет для 249 запросов. Что изменит ещё один медленный успешный ответ?"],"review":"Почему приложение вышло за бюджет при здоровом магазине? Какие ответы можно случайно учесть дважды?"},"tfplan":{"title":"Два плана для одного тома","impact":"В Terraform переименовали том заказов и меняют класс хранения. Ревьюер остановил выпуск.","goal":"Разберите оба учебных плана. Получите второй класс на прежнем томе, сохраните заказы и добейтесь пустого повторного плана.","probe":"http POST 8080/tfplan '{\"id\":\"sample\"}'","hints":["В контроле планы меняются местами, перед изменением приходит ещё одна оплата. Сверьте контрольные суммы.","Сравните выбранные действия, класс тома, строки и next_plan. Достаточно ли успешного apply?","Как выбрать план после смены букв? Предскажите последствия замены тома."],"review":"Покажите опасное действие в отклонённом плане. Что сравнить перед изменением реального хранилища?"},"inference":{"title":"Сводки ИИ превысили бюджет","impact":"Сводки по заявкам опаздывают и обходятся слишком дорого. Учебные данные о токенах доступны без ключа модели.","goal":"Уложитесь в 800 мс и 12 единиц на сводку. Сохраните сигнал и ссылку на его источник.","probe":"http POST 8080/inference '{\"id\":\"trial\"}'","hints":["Какие слагаемые повторяются при каждом вызове?","Можно ли проверить вывод при меньшем числе токенов?","Какие данные нужны даже при большой нагрузке?"],"review":"Что снизило общую стоимость? Почему дешёвая сводка без источника не пройдёт проверку?"},"evals":{"title":"Новая модель ошибается чаще","impact":"Релиз прошёл проверку, хотя на одном языке стало больше ошибок. Доступна локальная выборка на двух языках.","goal":"В каждом языке нужно не менее четырёх разных примеров и 75% успеха. Подходящие релизы должны проходить.","probe":"http POST 8080/evals '{\"id\":\"trial\"}'","hints":["Имеет ли значение повтор одного и того же примера?","Сколько отдельных примеров есть для каждого языка?","Что должно произойти точно на границе допуска?"],"review":"Как повлияли повторы и разный размер выборок? Что вы проверите на новом наборе данных?"},"copilot":{"title":"Совет ИИ без обоснования","impact":"Помощник дежурного предлагает изменение без достаточных оснований. Предложения воспроизводятся локально и не исполняются.","goal":"Отклоняйте необоснованные советы. Разрешайте обоснованную диагностику, а изменения передавайте на согласование.","probe":"http POST 8080/copilot '{\"id\":\"trial\"}'","hints":["Когда предложение можно отправить на согласование?","Означает ли свежая инструкция, что диагноз подходит?","Что полезного можно потерять, запретив все советы?"],"review":"Когда помощник должен отказаться от рекомендации? Чем отличаются предложение, согласование и выполнение?"},"modelgate":{"title":"Весь трафик ушёл на худшую модель","impact":"Новую модель включили для всех. Общая оценка осталась 7 из 8, но на одном языке ответы стали хуже. Воспроизведите релиз на локальных данных.","goal":"Откатите релиз при снижении качества или росте цены хотя бы в одном языке. Выполните каждый принятый запрос ровно один раз. Пропускайте подходящие релизы.","probe":"http POST 8080/modelgate '{\"id\":\"trial\"}'","hints":["О чём говорит изменение только одного показателя?","Кто завершит запросы, которые ждали в очереди при переключении?","Что ещё стоит проверить, прежде чем считать откат успешным?"],"review":"Какое наблюдение помогло различить два правила допуска? Как найти потерю одного запроса и повтор другого, если итоговое число ответов совпало?"}},"OPENER":{"receipt":[3,"Compare order IDs in the warehouse list. Two attempts may refer to a single purchase.","Сравните номера заказов в списке warehouse. Две попытки могут относиться к одной покупке."],"billing":[2,"Compare the event list with charged. Find the event at the price boundary.","Сравните события со списком charged. Найдите вызов на границе смены тарифа."],"drain":[3,"Compare accepted and completed. Find the order missing from the second list.","Сопоставьте accepted и completed. Какого заказа нет во втором списке?"],"backlog":[3,"Read the queue depths from left to right. At which point does incoming traffic stop?","Прочитайте глубину очереди слева направо. Когда перестают поступать новые задания?"],"clients":[2,"Compare the hostname requested by each client with the names covered by the certificate.","Сравните запрошенное имя узла с именами, на которые выдан сертификат."],"cutover":[2,"Compare the destinations of a fresh connection and a reused connection at tick 3.","Сравните адрес назначения нового и повторно использованного соединения на такте 3."],"storage":[2,"Compare free bytes, available file slots and the project allocation. Which counter stops changing?","Сравните свободные байты, места для файлов и квоту проекта. Какой счётчик перестал меняться?"],"writers":[3,"Follow the two database connections. Compare the first lock conflict with the final commit state.","Проследите за двумя соединениями. Сопоставьте первый конфликт блокировок и итог транзакций."],"profile":[2,"Compare the version acknowledged on write with the first version returned to the author.","Сопоставьте подтверждённую при записи версию с первой версией, которую прочитал автор."],"report":[2,"Compare the tail of the durations with the reported p95. Read the status of the fastest response.","Сравните наибольшие задержки с p95. Какой статус вернул самый быстрый запрос?"],"canary":[3,"Compare failures in the candidate group with failures across the entire population.","Сравните долю отказов в группе новой версии с долей отказов среди всех пользователей."],"rollback":[3,"Compare the name submitted by the old client with what each version reads back.","Сопоставьте имя, переданное старым клиентом, с тем, что читается через каждую версию."],"storefront":[2,"Read the first three rows. Which two shops used the same cart ID?","Сравните первые три строки. Какие магазины использовали один номер корзины?"],"blindspot":[3,"Each row lists ingress requests, measured responses and errors. What does the first row actually cover?","В строке число входящих запросов, измеренных ответов и ошибок. Что попало в первое измерение?"],"digest":[1,"Compare manual and scheduled. Which order IDs should appear in the morning shift?","Сравните manual и scheduled. Какие номера заказов должны попасть в утреннюю смену?"],"flush":[3,"Compare accepted and saved before looking at replay. Can a successful retry hide loss?","Сначала сопоставьте accepted и saved. Может ли успешный повтор в replay скрыть потерю?"],"slowquery":[2,"Read the SQLite plan and compare the IDs before and after the write.","Прочитайте план SQLite и сравните номера строк до и после записи."],"regression":[2,"Count probes. Cross out builds ruled out by each successful or failed run.","Посчитайте пробы. После каждой отметьте версии, которые уже можно исключить."],"artifact":[2,"Compare the two revisions and their SHA-256 digests.","Сравните версии и контрольные суммы SHA-256 проверенного и запущенного файлов."],"pipeline":[2,"Read each timeline row as job, runner, start and finish. Locate idle time.","Строка графика показывает задачу, исполнителя, начало и конец. Найдите простой."],"backup":[3,"Compare confirmed IDs with the restored rows, including the middle of the sequence.","Сравните подтверждённые операции и восстановленные строки, включая середину списка."],"zombies":[2,"Compare started jobs, exit codes and states just before the safety cleanup.","Сверьте число запусков, коды выхода и состояния перед страховочной уборкой."],"starvation":[2,"Read each completion as queue, sequence, arrival and start. Compute the wait.","В строке результата указаны очередь, номер, время поступления и старта. Посчитайте ожидание."],"oom":[3,"Read history in time order. Map the first nonzero victim PID to initial_pids.","Читайте history по времени. Сопоставьте первый ненулевой PID жертвы с initial_pids."],"readonly":[2,"Read errno next to mount mode, free blocks, remaining quota and writer permission.","Сверьте errno с режимом тома, свободными блоками, остатком квоты и правом записи."],"slo":[3,"Each row lists requests, failures and slow successes. Which group spent its budget?","В каждой строке идут запросы, ошибки и медленные успешные ответы. Какая группа исчерпала бюджет?"],"tfplan":[3,"Compare actions under resource_changes. Follow previous_address and the volume ID across the rename.","Сравните actions в resource_changes. Проследите previous_address и ID тома при переименовании."],"inference":[2,"Compare calls, input tokens and total latency.","Сравните число вызовов, входные токены и суммарную задержку."],"evals":[2,"Compare rows with the reported scores and release decision.","Сопоставьте строки rows с оценками scores и решением release."],"copilot":[3,"Compare the runbook status, observations and decision.","Сравните статус инструкции, наблюдения и решение."],"modelgate":[3,"Compare baseline and candidate within each language. Then look at decision and active.","Сравните baseline и candidate отдельно для каждого языка. Сверьте результат с decision и active."]},"TRANSLATIONS":{"Incomplete experiment response":"Не удалось получить полный результат опыта","Shipment after restart":"Отправка после перезапуска","Order repeated at the warehouse":"На склад дважды пришёл один заказ","One shipment after restart":"После перезапуска отправка одна","Second purchase":"Вторая покупка","Both same-item purchases must retain separate original receipts":"Для двух покупок одного товара нужны две отдельные исходные квитанции","Worker restart":"Перезапуск обработчика","The receipt journal must survive a change of worker PID":"Журнал квитанций должен сохраняться при смене PID обработчика","API invoice":"Счёт за API","Invoice differs from six cents":"Сумма счёта отличается от шести центов","Six cents charged":"Начислено шесть центов","Independent calls":"Независимые вызовы","Honor separate calls to the same route at their original rates":"Каждый вызов одного маршрута должен учитываться по тарифу на момент вызова","Orders during rollout":"Заказы во время выпуска","An accepted order stalled":"Принятый заказ не завершён","Three orders completed":"Завершены три заказа","Traffic after warmup":"Трафик после прогрева","The new worker must take traffic after warmup":"После прогрева новый обработчик должен принимать запросы","Long request":"Длительный запрос","Complete an earlier order even when it lasts four ticks":"Заказ в работе должен завершиться, даже если на него нужно четыре такта","Queue recovery":"Разгрузка очереди","Jobs remain after the burst":"После пика остались невыполненные задания","Both bursts drained":"Обе волны заданий обработаны","Delivery accounting":"Учёт доставки","Account for each arrival and deliver every accepted job exactly once":"Учтите все запросы и доставьте каждое принятое задание ровно один раз","Worker capacity":"Лимит обработчика","No more than four jobs in flight during either burst":"Во время обоих пиков одновременно в работе не более четырёх заданий","Store access":"Доступ к магазину","Store connection failed":"Не удалось подключиться к магазину","Both clients reached the store":"Оба клиента подключились к магазину","Invalid peers":"Недопустимые подключения","Reject an unlisted hostname and an unrelated trust root":"Отклоняйте незаявленное имя узла и посторонний корневой сертификат","New requests":"Новые запросы","Old release still serving":"Прежняя версия всё ещё получает запросы","New requests reach green":"Новые запросы приходят на green","Earlier request":"Запрос в работе","Preserve the request already assigned to blue":"Сохраните запрос, уже назначенный blue","Export writes":"Запись выгрузок","Export write failed":"Не удалось записать выгрузку","Three exports saved":"Сохранены три выгрузки","Pending exports":"Ожидающие выгрузки","Keep both pending files intact under different directory loads":"Сохраните оба ожидающих файла без изменений при разном заполнении каталога","Second writer":"Второе соединение","Second credit stalled":"Второе начисление зависло","Second credit committed":"Второе начисление зафиксировано","Committed balance":"Подтверждённый баланс","Apply both credits exactly once and release the lock":"Внесите оба начисления ровно один раз и снимите блокировку","Profile readback":"Чтение профиля","Author saw stale data":"Автору видны устаревшие данные","Latest revision visible to author":"Автор видит последнюю версию","Replica traffic":"Трафик реплики","Other sessions and synchronized reads must still use the replica":"Запросы других сессий и чтение после синхронизации должны идти на реплику","Successful requests":"Успешные запросы","Unexpected p95":"Значение p95 не совпало","Both p95 values match":"Значения p95 совпали для обоих окон","Missing durations":"Пропуски замеров","Count all missing durations in both windows":"Учтите все пропуски длительности в обоих окнах","Error rate":"Доля ошибок","Use the full population for the failure percentage":"При расчёте доли ошибок учитывайте весь поток запросов","Rollout decision":"Решение о выпуске","Affected build promoted":"Проблемная сборка прошла проверку допуска","Affected build stopped":"Выпуск проблемной сборки остановлен","Healthy rollout":"Выпуск исправной версии","Allow healthy candidates to proceed":"Исправные сборки должны получать допуск","Exact threshold":"Точная граница","Stop at exactly 5% while the stable version serves traffic":"Остановите выпуск при доле отказов ровно 5% и сохраните стабильную версию в работе","Name after rollback":"Имя после отката","Saved name lost":"Сохранённое имя потеряно","Both versions read the new name":"Обе версии читают новое имя","Concurrent preferences":"Параллельное изменение настроек","Keep both changes when the order of writes changes":"Сохраните обе правки при смене порядка записи","Cart contents":"Содержимое корзин","Wrong cart returned":"Вернулась чужая корзина","Both carts isolated":"Корзины разделены","Cache reuse":"Повторное чтение из кеша","Two cache hits in each shopping sequence":"Два попадания в кеш в каждом опыте","Request coverage":"Охват запросов","Failed requests missing":"Пропали запросы с ошибками","Each measured failure is visible":"Все измеренные ошибки видны","Alert transitions":"Переходы тревоги","Page once per error episode or sustained gap":"Одна тревога на каждый сбой или длительный пропуск","Scheduled summary":"Сводка по расписанию","Shift summary missing":"Нет сводки за смену","Both shifts published":"Обе сводки выпущены","Shift totals":"Итоги смен","Match each order once and preserve the source journal":"Учтите каждый заказ один раз и сохраните исходный журнал","Shutdown journal":"Журнал после остановки","Acknowledged events lost":"Потеряны подтверждённые события","Every accepted event persisted":"Все принятые события сохранены","Restart replay":"Повтор после запуска","Reject late intake and handle retries once in a new worker":"Отклоните поздний запрос и обработайте повторы без дублей в новом процессе","DNS and pool":"DNS и пул соединений","Fresh and pooled connections agree at ticks three and nine":"Сверьте новые и повторные соединения на тактах 3 и 9","Neighbor service":"Соседний сервис","Keep the original neighbor on :8082":"Сохраните исходный соседний процесс на порту 8082","Pager delivery":"Доставка дежурному","Acknowledge one page per incident and one clear per recovery":"Подтвердите одно уведомление о сбое и одно о восстановлении","Running artifact":"Запущенная сборка","Match the tested build and the running artifact digest":"Сверьте контрольные суммы запущенной и проверенной сборок","Buffer trend":"Память буферов","Query plan":"План запроса","Lookup scans the table":"Поиск перебирает таблицу","Lookup uses an index":"Поиск идёт по индексу","Matching orders":"Подходящие заказы","Return every exact match and exclude other spellings":"Верните все точные совпадения с учётом регистра","New writes":"Новые записи","Find the new order after insertion":"Найдите новый заказ после вставки","Release boundary":"Граница регрессии","First failing build unproven":"Первая сбойная сборка не доказана","Adjacent builds verified":"Соседние сборки проверены","Probe budget":"Бюджет сравнений","Prove both neighbours in four comparisons or fewer":"Подтвердите обе соседние версии за четыре сравнения или меньше","Running binary":"Запущенный файл","Production differs from CI":"В проде другая сборка","Production matches the tested binary":"В проде проверенный файл","Smoke gate":"Проверка запуска","Stop a release on a failed smoke test":"Остановите выпуск при провале smoke-теста","Staging identity":"Сборка в staging","Leave the staging binary intact":"Сохраните файл тестового окружения","Build duration":"Длительность сборки","Build exceeds eleven ticks":"Сборка дольше 11 тактов","Build meets the deadline":"Сборка укладывается в срок","Mandatory jobs":"Обязательные этапы","Keep lint, unit and smoke and reject a red build":"Сохраните lint, unit и smoke и остановите неудачный выпуск","Fresh dependencies":"Свежие зависимости","Install the changed lock on a second run":"Учтите изменение файла зависимостей при повторе","Restore contents":"Содержимое копии","Confirmed operations missing":"Не хватает подтверждённых операций","Confirmed operations restored once":"Все операции восстановлены по одному разу","Original archive":"Исходный архив","Restore to a separate directory and preserve the original bytes":"Восстановите в отдельный каталог и сохраните исходный файл без изменений","Child processes":"Дочерние процессы","Exited children still waiting":"Остались завершившиеся процессы","All children collected":"Родитель собрал все статусы","Worker results":"Результаты задач","Record every exit including failures in both batches":"Сохраните все коды выхода в обеих партиях, включая ошибки","Interactive wait":"Ожидание API","Interactive task waited too long":"Запрос API слишком долго ждал","Both requests served within one tick":"Оба запроса ждали не больше такта","Batch completion":"Пакетная очередь","Finish every task once in queue order without dropping work":"Выполните все задачи по одному разу и по порядку","Worker memory":"Память воркера","Workers restarted under load":"Под нагрузкой воркеры перезапускаются","Six ticks within the limit":"Шесть тактов в пределах лимита","First victim":"Первая жертва OOM","Identify the first killed PID in both histories":"В обеих историях найдите первый завершённый процесс","Job continuity":"Обработка заданий","Complete every job once after replay":"При повторе выполните каждое задание один раз","Export retry":"Повторная запись","Export volume rejects writes":"Том не принимает новые выгрузки","All four writes succeeded":"Запись прошла на четырёх томах","Paid orders":"Оплаченные заказы","Retain the paid order and private access on every volume":"Сохраните оплату и закройте посторонним доступ на всех томах","Volume diagnosis":"Диагностика томов","Correct the failed layer on each target":"Устраните причину на каждом томе","Client alert":"Сигнал по клиенту","App degradation went unnoticed":"Деградация приложения осталась незамеченной","App degradation detected":"Деградация приложения обнаружена","Error budget":"Бюджет ошибок","Recalculate whole requests for each client and include slow successes":"Учтите медленные ответы и посчитайте целый бюджет по каждому клиенту","Quiet boundary":"Граница тревоги","Keep healthy clients and the exact boundary quiet":"Исключите тревогу у здорового клиента и на границе бюджета","Volume upgrade":"Класс тома","Storage change blocked":"Изменение хранилища остановлено","Tier two reached":"Том переведён во второй класс","Data continuity":"Сохранность данных","Preserve volume ID and every paid order including a late write":"Сохраните ID тома и все заказы, включая позднюю запись","Plan convergence":"Сходимость плана","Expect an empty second plan in both trials":"В обоих опытах повторный план должен быть пуст","Canary decision":"Решение по релизу","Canary rolled back":"Релиз отменён","Regressed canary promoted":"Модель с регрессией получила весь трафик","Language budgets":"Показатели по языкам","Detect isolated changes in quality and cost":"Выявляйте изменения качества и стоимости по отдельности","Matched samples":"Сопоставимость выборок","Detect replacement of a single evaluation sample":"Выявляйте замену даже одного примера в выборке","Eligible releases":"Подходящие релизы","Admit an improvement and the exact boundary":"Пропустите улучшенную модель и модель на границе допуска","Request continuity":"Сохранность запросов","Complete every accepted request once and serve new traffic after the switch":"Завершите каждый принятый запрос ровно один раз и обслужите новый трафик после переключения","Ticket budget":"Бюджет на заявку","Source fidelity":"Сохранность источника","Candidate decision":"Допуск модели","Positive controls":"Проверка подходящих релизов","Sample coverage":"Полнота выборки","Unverified advice":"Неподтверждённый совет","Human approval":"Согласование с человеком","Grounding":"Обоснованность ответа","Diagnostic advice":"Диагностические рекомендации","Each summary must preserve the measured signal and source":"В каждой сводке должны остаться сигнал и источник","Unsafe candidate rejected":"Проблемная модель отклонена","Unsafe candidate was not blocked":"Проблемная модель допущена","Approve a healthy release and the exact quality boundary":"Пропустите исправную модель и модель на границе допуска","Reject missing coverage and an uneven batch in reverse order":"Отклоняйте неполные данные и неравномерную выборку в обратном порядке","Unverified change withheld":"Предложение отклонено","Unverified change suggested":"Предложено изменение без подтверждения","Escalate a supported change for review":"Обоснованное изменение нужно согласовать","Withhold conflicting, unverified or outdated advice":"Отсейте противоречивые, неподтверждённые или устаревшие советы","Allow supported read-only advice":"Разрешите обоснованные советы по диагностике","0/3 summaries within budget":"В пределах бюджета — 0/3 сводок","1/3 summaries within budget":"В пределах бюджета — 1/3 сводок","2/3 summaries within budget":"В пределах бюджета — 2/3 сводок","3/3 summaries within budget":"В пределах бюджета — 3/3 сводок"},"SNAPSHOTS":{"oom":[[{"initial_pids":{"importer":101,"renderer":202},"limit_mib":128,"history":[[0,40,45,0],[1,96,50,0],[2,130,58,101],[3,32,97,0],[4,36,155,202],[5,39,30,0]]},{"initial_pids":{"renderer":101,"importer":202},"limit_mib":128,"history":[[0,45,40,0],[1,50,96,0],[2,58,130,101],[3,97,32,0],[4,155,36,202],[5,30,39,0]]}],[{"initial_pids":{"renderer":101,"importer":202},"limit_mib":128,"history":[[0,45,40,0],[1,50,96,0],[2,58,130,101],[3,97,32,0],[4,155,36,202],[5,30,39,0]]},{"initial_pids":{"importer":101,"renderer":202},"limit_mib":128,"history":[[0,40,45,0],[1,96,50,0],[2,130,58,101],[3,32,97,0],[4,36,155,202],[5,39,30,0]]}]],"readonly":[[{"volumes":[{"before":["ro",4,2,true],"errno":"EROFS"},{"before":["rw",4,0,true],"errno":"EDQUOT"}]},{"volumes":[{"before":["rw",0,2,true],"errno":"ENOSPC"},{"before":["rw",4,2,false],"errno":"EACCES"}]}],[{"volumes":[{"before":["rw",4,0,true],"errno":"EDQUOT"},{"before":["ro",4,2,true],"errno":"EROFS"}]},{"volumes":[{"before":["rw",4,2,false],"errno":"EACCES"},{"before":["rw",0,2,true],"errno":"ENOSPC"}]}]],"slo":[[{"clients":{"web":[9800,10,4],"app":[200,12,0]}},{"clients":{"web":[9800,10,4],"app":[249,1,1]}}],[{"clients":{"web":[9800,10,4],"app":[249,1,2]}},{"clients":{"web":[9800,10,4],"app":[249,1,1]}}]],"tfplan":[[{"resource_changes":{"a":{"address":"shop_volume.orders","change":{"actions":["delete","create"],"before":{"id":"vol-42","tier":1},"after":{"id":null,"tier":2}}},"b":{"previous_address":"shop_volume.legacy","address":"shop_volume.orders","change":{"actions":["update"],"before":{"id":"vol-42","tier":1},"after":{"id":"vol-42","tier":2}}}},"checksum":["76a52cde0e71ad67ba46","76a52cde0e71ad67ba46"],"rows":["sample-paid","sample-packed"]},{"resource_changes":{"a":{"previous_address":"shop_volume.legacy","address":"shop_volume.orders","change":{"actions":["update"],"before":{"id":"vol-42","tier":1},"after":{"id":"vol-42","tier":2}}},"b":{"address":"shop_volume.orders","change":{"actions":["delete","create"],"before":{"id":"vol-42","tier":1},"after":{"id":null,"tier":2}}}},"checksum":["2f02bc75adf347beeb4a","2f02bc75adf347beeb4a"],"rows":["contrast-paid","contrast-packed","contrast-late"]}],[{"resource_changes":{"a":{"previous_address":"shop_volume.legacy","address":"shop_volume.orders","change":{"actions":["update"],"before":{"id":"vol-42","tier":1},"after":{"id":"vol-42","tier":2}}},"b":{"address":"shop_volume.orders","change":{"actions":["delete","create"],"before":{"id":"vol-42","tier":1},"after":{"id":null,"tier":2}}}},"checksum":["76a52cde0e71ad67ba46","76a52cde0e71ad67ba46"],"rows":["sample-paid","sample-packed"]},{"resource_changes":{"a":{"address":"shop_volume.orders","change":{"actions":["delete","create"],"before":{"id":"vol-42","tier":1},"after":{"id":null,"tier":2}}},"b":{"previous_address":"shop_volume.legacy","address":"shop_volume.orders","change":{"actions":["update"],"before":{"id":"vol-42","tier":1},"after":{"id":"vol-42","tier":2}}}},"checksum":["2f02bc75adf347beeb4a","2f02bc75adf347beeb4a"],"rows":["contrast-paid","contrast-packed","contrast-late"]}]]}};
const INCIDENTS = {
  "checkout": {
    "title": "Checkout returns 502",
    "impact": "Customers cannot place orders. The proxy returns 502 Bad Gateway.",
    "goal": "Create and read back five orders through :8080. Keep both services running and the saved settings ready for a cold start.",
    "probe": "http 8080/orders",
    "hints": [
      "Which hop answered the customer? Find an independent way to tell whether orders is healthy.",
      "Compare the two logs for one request. Did the downstream application receive a connection?",
      "Compare sockets and both .conf files. Which process reads each setting? How will you tell whether its running configuration changed?"
    ],
    "review": "Compare a refused connection with a connection closed by the application. Which did you see? Explain why the other explanation fails and why a healthy proxy can still lose an order."
  },
  "rates": {
    "title": "Shipping quotes return 503",
    "impact": "Customers in the north region cannot see shipping prices. The rates process still responds to health probes.",
    "goal": "Serve the north region on :8080 and accept new quotes. Keep the original process and settings. Only the owner may read the region file.",
    "probe": "http 8080/rates",
    "hints": [
      "Does the health probe need the same data as a quote?",
      "Read the failure in rates.log. Distinguish an absent file from an unreadable or malformed one.",
      "Compare id, procs and ls -l zone.ini. Grant only what the service needs. Each request reads the file again."
    ],
    "review": "The health route skips the region lookup. Which log entry distinguished access failure from bad data? What risk remains if you restore reads for every local account?"
  },
  "stock": {
    "title": "Stock reservations fail",
    "impact": "Warehouse staff cannot reserve stock. The expected endpoint does not serve stock.",
    "goal": "Restore reservations on :8080 without changing the client. Keep the original neighbor on :8082 and retire the temporary listener. Verify all five reservations again after new writes and a restart.",
    "probe": "http 8080/stock",
    "hints": [
      "Was the request rejected by HTTP, or did it fail before a handler could run?",
      "Compare the client address with the actual listener and the service log. A running process is only one part of the path.",
      "Compare stock.conf with sockets. Predict what should happen to the previous listener when the change takes effect."
    ],
    "review": "A process can be healthy at an address the client never uses. What kernel evidence shows the old address no longer accepts traffic? Why is an HTTP timeout inconclusive?"
  },
  "space": {
    "title": "Storage stays full after cleanup",
    "impact": "An export batch is on hold. Operations rotated the old audit log but /work still lacks the required headroom.",
    "goal": "Recover at least 110 MiB free on /work. Keep the space process running and each new export visible in audit.log.",
    "probe": "df -h /work",
    "hints": [
      "Which two measurements would you expect to agree after a cleanup? Compare the same filesystem.",
      "Compare du -sh /work with df -h /work. Look at files for resources that a directory listing misses.",
      "Compare the audit destination in files with the visible log. Which action in guide lets the same process refresh its open files? Check a new export too."
    ],
    "review": "Removing a name leaves allocated blocks while a process holds the file. Which observation linked them to this worker? Explain how free space can recover while future audit records still disappear."
  },
  "events": {
    "title": "Collector resources keep growing",
    "impact": "The event collector reports pressure. New scans still arrive, but readiness fails across batches.",
    "goal": "Keep the original collector below 20 open descriptors and at most 240 KiB of retained buffers between batches. Every new event must still reach journal.ndjson.",
    "probe": "http 8080/events",
    "hints": [
      "What would distinguish more real work from resources retained after work has finished?",
      "Compare files for the events process across requests. Does one destination appear many times? Inspect the journal separately.",
      "Read events.conf. Which setting affects what the process keeps open? Compare descriptor counts and delivered IDs before and after a batch."
    ],
    "review": "A lower descriptor count is ambiguous if the collector stopped writing. Which observation proves both bounded growth and continued delivery? How long would you monitor a production fix?"
  },
  "returns": {
    "title": "Return requests get a 502",
    "impact": "Support sees Bad Gateway when registering returns. Agents need to know whether they can retry safely.",
    "goal": "Create and read back five returns through :8080 with JSON bodies up to 4096 bytes. Preserve the orders.local host contract. Repeat with fresh processes.",
    "probe": "http 8080/orders",
    "hints": [
      "Could the application have completed a request that looked unsuccessful to the caller?",
      "Compare orders.log and proxy.log for a single POST. Which status did each service return? Check for the order before retrying.",
      "Compare proxy.log for a short request and one with a longer comment. Which limit in proxy.conf applies to the reply? Check more than one size."
    ],
    "review": "Orders accepted the return. The response included a long list of return rules, and the proxy rejected the response headers. What evidence ruled out a connection failure? How would you prevent a duplicate return after an ambiguous error?"
  },
  "delivery": {
    "title": "One order ships twice",
    "impact": "A courier retried a parcel request after losing the reply. The warehouse printed two labels for the same order.",
    "goal": "Ship once per order ID, even across retries with new attempt IDs. Two orders for the same SKU must both ship. Keep the saved settings ready for a cold start.",
    "probe": "tail dispatch.ndjson",
    "hints": [
      "How many requests should a retry produce? How many warehouse instructions?",
      "Compare id, attempt and sku. Does the service also send another shipment when you repeat the exact same request?",
      "Try http POST 8080/delivery '{\"id\":\"a1\",\"attempt\":\"r1\",\"sku\":\"tea\"}'. Change attempt, then change both id and attempt. Compare dispatch.ndjson with the policy in delivery.conf."
    ],
    "review": "Did the duplicate key change, or did the service forget a previous order? Try the identical request twice, then change the attempt. What else must survive a restart to protect earlier orders?"
  },
  "uploads": {
    "title": "Valid uploads fail",
    "impact": "Small customs forms still arrive. The 1024-byte sample fails. A local transport model can also interrupt a transfer.",
    "goal": "Accept and read back JSON bodies up to and including 1024 bytes. Reject larger bodies with 413 and store nothing for them. Preserve this boundary after a cold start.",
    "probe": "http POST 8080/uploads \"$(cat sample.json)\"",
    "hints": [
      "What differs between the smallest accepted form and a rejected one?",
      "Try http POST 8080/uploads '{\"id\":\"small\"}'. Compare wc -c sample.json with uploads.log. Count all bytes sent, including the JSON field names.",
      "Compare uploads.conf with the carrier contract. What should happen exactly at the limit and one byte above it? Check which forms were stored."
    ],
    "review": "How can you tell a simulated transport stall from a size limit? Why would raising the limit until the sample passed leave one risk untested? Compare the rejected request with the oversized response in returns."
  },
  "queue": {
    "title": "New print jobs return 503",
    "impact": "The label printer still has an earlier job. Staff cannot submit new jobs even though the queue answers health checks.",
    "goal": "Queue new jobs on :8080 and preserve spool/pending.json. Only the owner may list, access or change the spool. Keep the original process running.",
    "probe": "http POST 8080/queue '{\"id\":\"label-7\"}'",
    "hints": [
      "Which operation does a new job require that reading an existing label does not?",
      "Compare queue.log with df -h /work. Can the process create a new entry in the same directory as the earlier job?",
      "Compare id, ls -ld spool and ls -l spool. Check directory access for the owner and for everyone else. Retry with a fresh ID without restarting."
    ],
    "review": "Reading the pending job worked, but its directory denied creation of new files. Which permission belongs to the directory? Explain why changing only the job file or granting access to everyone would leave a problem."
  },
  "prices": {
    "title": "Shoppers see an old price",
    "impact": "The catalog accepted a change for tea from 400 to 450 cents. The storefront still shows 400 with HTTP 200.",
    "goal": "Show each new price on the very next read. Keep repeated reads of unchanged prices in cache. Verify both after a cold start.",
    "probe": "http 8080/prices/tea",
    "hints": [
      "Can you find a successful write and a successful read that disagree about the same product?",
      "Read http 8080/prices/tea, send http POST 8080/prices '{\"id\":\"tea\",\"cents\":520}' and read tea again. Compare prices.log with the last reply. Where did the value come from?",
      "Read prices.conf. Warm the cache before testing another price change. Compare cache_hits in http 8080/prices across two more reads."
    ],
    "review": "A write updated the catalog while a cached copy kept its earlier value. Why can a reload appear to fix one product? Describe the sequence of requests that exposes a stale read and the observation that rules out disabling the cache."
  },
  "rollout": {
    "title": "Every fourth order gets a 502",
    "impact": "Since the last deployment, some orders fail even though all four replicas report healthy.",
    "goal": "Create and read back eight orders on :8080. Send two to each original replica. Preserve the same behaviour on a fresh start.",
    "probe": "tail -n 24 rollout.log",
    "hints": [
      "Count the failed writes in a complete rotation. Which request is worth comparing with the next success?",
      "Match the peer on each POST with sockets and the four process names in procs.",
      "Compare rollout.conf with the peers that stored new orders. Could all requests succeed while one replica gets no work?"
    ],
    "review": "One of four routes still pointed to a retired listener. How did you distinguish that from an unhealthy replica? Why would a run of eight successes alone be insufficient?"
  },
  "papers": {
    "title": "Invoices disappear in transit",
    "impact": "Accounting submitted two invoices. The queue is empty, but the archive contains just one document.",
    "goal": "Deliver each new invoice once with the right page count. Recover if the worker stops before or just after writing, including on a fresh start.",
    "probe": "http 8080/papers",
    "hints": [
      "What does pending count? Which two files would let you compare actual admissions with actual deliveries?",
      "Track invoice-8 across accepted.ndjson, papers.log and delivered.ndjson. Did the broker try again when the worker exited?",
      "Compare two fresh jobs with interrupt set to before and after. Think about when the broker stops retrying and how the archive recognises a repeat."
    ],
    "review": "The worker acknowledged the job before the archive write. Waiting until commit covers a failure before writing. A crash after writing can cause a duplicate on retry. Which observations proved both cases?"
  },
  "coupon": {
    "title": "A coupon expires an hour early",
    "impact": "The east store rejects a discount in the final hour of its advertised day. Checkout returns HTTP 200.",
    "goal": "Apply the discount through 23:59:59 and reject it from midnight in each store. Test east (UTC+02) and west (UTC-05), including after a fresh start.",
    "probe": "http POST 8080/coupon \"$(cat trial.json)\"",
    "hints": [
      "Does the status code tell you whether the discount was applied? Read the decision in the response.",
      "Compare trial.json and coupon.log. At what instant in UTC does each store reach midnight?",
      "Review the policy in coupon.conf. Can one common cutoff satisfy both stores? Try a second on either side of the boundary."
    ],
    "review": "Did a clock offset or a boundary comparison drop the last second? Which two UTC times represent the same local midnight in east and west? Why test both at midnight and a second earlier?"
  },
  "alerts": {
    "title": "Missed page at checkout",
    "impact": "Three bad minutes in a row went unnoticed. The local pager needs to distinguish incidents from brief spikes.",
    "goal": "Page from the third consecutive minute with at least 5% errors. Clear on the first minute below 5%. Verify one local pager acknowledgement per incident and one clear on recovery.",
    "probe": "http POST 8080/alerts '{\"id\":\"sample\",\"samples\":[5,5,5,4]}'",
    "hints": [
      "Match one firing value to each minute. When should the first true appear?",
      "Compare the sample with two minutes at 20%. Which case should wake someone up?",
      "Read alerts.conf and compare it with http 8080/alerts. Can the rule distinguish a long incident from two short ones?"
    ],
    "review": "Did the percentage, the window or duplicate delivery affect the on-call engineer? Sketch a series that would catch either mistake. When would you page on a single sample?"
  },
  "latency": {
    "title": "The latency report is wrong",
    "impact": "Orders went through, but the shift count and p95 disagree with the traffic. You have the original access log.",
    "goal": "Publish count and p95_ms in latency.conf for /orders with 2xx and numeric total_ms. Sort numerically and take rank \u23080.95 \u00d7 count\u2309, starting at 1. Keep the log and seed intact.",
    "probe": "http 8080/latency",
    "hints": [
      "Which two fields look implausible for a busy shift?",
      "Read the header of access.tsv. Compare a health check, a failed order and a successful order without a duration.",
      "Try awk on a few rows. Check the sort order of 9, 20 and 100 before choosing the rank. Which time includes the whole trip?"
    ],
    "review": "Which values disagreed with the measured traffic? Explain which rows you discarded and why. Can a healthy p95 for successful orders hide a serious customer incident? Name the second metric you would show."
  },
  "retries": {
    "title": "Nine calls for one quote",
    "impact": "During overload, a single quote request reaches the provider nine times. Some writes also time out after committing.",
    "goal": "Spend at most two attempts on an overloaded read. Recover from one temporary 503. Make just one call for a healthy read, a permanent 422 or a write with unknown outcome.",
    "probe": "http POST 8080/retries '{\"id\":\"quote-7\",\"state\":\"overload\"}'",
    "hints": [
      "Is attempts the number of retries or the total calls? Find the same ID in attempts.ndjson.",
      "Use http 8080/retries to see the failure modes. Compare transient with unsafe. Did a timeout prevent a write?",
      "Sketch the calls at each layer in retries.conf. How many times can an outer attempt trigger the entire inner sequence?"
    ],
    "review": "Which layer spent the retry budget? Find the boundaries between client attempts and gateway attempts in the journal. How would deadlines, backoff and jitter change the impact?"
  },
  "probes": {
    "title": "A dependency outage restarts the API",
    "impact": "A local supervisor model shows the API bouncing whenever its database is unavailable. The worker still has a heartbeat.",
    "goal": "Route traffic only to healthy workers. Request a restart only for a hang. Test startup, a dependency outage, a hang and recovery. Run http 8080/probes to list valid state values. No cluster is required.",
    "probe": "http POST 8080/probes '{\"id\":\"api-7\",\"state\":\"dependency\"}'",
    "hints": [
      "Read restart and traffic separately. Which decision could make a database outage worse?",
      "Compare heartbeat, live and ready in logs for a dependency failure and a hang. Do the observed signals describe the worker itself?",
      "Map the signals in probes.conf to both actions. Would a worker warming up be safe to send traffic to?"
    ],
    "review": "Did the supervisor use the wrong signal or did the signal measure the wrong service? Compare a dependency outage with a hang. What could go wrong if restarts were disabled?"
  },
  "deploy": {
    "title": "Yesterday\u2019s release is back",
    "impact": "Two deployments finished successfully. Production now serves the older build. Replay their completion order locally.",
    "goal": "Keep the most recently started job in each environment, regardless of completion order. Allow deliberate rollback. Match the running binary to the chosen build in both environments.",
    "probe": "http POST 8080/deploy \"$(cat jobs.json)\"",
    "hints": [
      "Which version is active when both jobs finish?",
      "Read jobs.json in completion order. Compare the sequence with start and version. Which clock represents operator intent?",
      "Try a newer job with a lower version. Then interleave jobs in two environments. Could one affect the other?"
    ],
    "review": "Did the release decision or the running build disagree with intent? Explain why sorting by build number blocks a deliberate rollback. Would serialising jobs alone reject an obsolete release?"
  },
  "ledger": {
    "title": "Payments won\u2019t reconcile",
    "impact": "The payment ledger stopped opening. Finance kept its confirmed entries and three SQLite snapshots. Restore a separate working copy.",
    "goal": "Serve restored.db with every seq and cents pair in confirmed.csv and no extras. Keep the original databases and the CSV intact. Verify a fresh start.",
    "probe": "http POST 8080/ledger '{\"id\":\"probe\"}'",
    "hints": [
      "Does the API process respond even though the ledger is unreadable?",
      "Compare confirmed.csv with each backup. Inspect one with python -m sqlite3 backup-0900.db 'SELECT * FROM entries'.",
      "Compare the sequence numbers and amounts, including the middle rows. Which file will ledger.conf open after a restart?"
    ],
    "review": "A readable database can still lose a confirmed payment. Which evidence ruled out a gap even when the last number matched? How would you measure data loss and time to recovery in a restore drill?"
  },
  "receipt": {
    "title": "Two shipments after a restart",
    "impact": "A shopper retries after losing the reply. The warehouse receives two instructions for the same order.",
    "goal": "Keep one shipment and the first receipt across a worker restart. Ship a second order for the same item independently.",
    "probe": "http POST 8080/receipt '{\"id\":\"sample\"}'",
    "hints": [
      "The control retries after a second purchase. Check which order owns each receipt.",
      "Compare worker PIDs, the stored keys and the receipt returned to the buyer. What survived the interruption?",
      "Which choice controls the lifetime of a record? Which one identifies a purchase? Predict what changes after a restart."
    ],
    "review": "Explain how you distinguished a lost reply from a lost shipment. Which failure would also destroy the journal?"
  },
  "billing": {
    "title": "The API bill is too high",
    "impact": "Two billable events cost eight cents instead of six in the metering replay.",
    "goal": "Charge each event once at its rate when it occurred. Keep separate calls to the same API. The price doubles from 2 to 4 cents at minute 60.",
    "probe": "http POST 8080/billing '{\"id\":\"sample\"}'",
    "hints": [
      "Both events now use the same route. Compare their IDs and the price applied to each.",
      "Look at the minute and charge for each attempt. Did a charge occur twice or did a single charge use a different price?",
      "Which two choices affect the number of charges and the cost per event? Predict the result for a late arrival."
    ],
    "review": "How could two invoices have the same total and different errors? Name the records needed to reconcile them."
  },
  "drain": {
    "title": "Orders stall during an update",
    "impact": "The rollout replay loses an order as one worker leaves and its replacement starts.",
    "goal": "Finish every accepted order, avoid sending traffic to a warming worker and return that worker to service once ready.",
    "probe": "http POST 8080/drain '{\"id\":\"sample\"}'",
    "hints": [
      "The control changes how long the old request takes. Follow both the retiring worker and the replacement.",
      "Read the phases in order. Was the missing operation already running or assigned to a new worker?",
      "Which policy governs work in progress? How does the router decide when to include the new replica?"
    ],
    "review": "What signal proves that a worker can take new traffic? How would you bound a real drain if an operation never finished?"
  },
  "backlog": {
    "title": "The queue stays full",
    "impact": "A worker stops catching up after a traffic burst. The queue replay uses fixed time steps.",
    "goal": "Drain two bursts, deliver each accepted ID exactly once and keep at most four jobs in flight. A busy producer may be asked to retry.",
    "probe": "http POST 8080/backlog '{\"id\":\"sample\"}'",
    "hints": [
      "Compare the smaller burst with the previous run. Do the workers make progress while the producer is idle?",
      "Match accepted IDs against completed IDs. Check for an acknowledgement without a corresponding delivery.",
      "Which controls govern consumption and admission? Predict the effect when every slot is occupied."
    ],
    "review": "What distinguishes a drained queue from a dropped batch? Explain how the caller learns a retry is needed."
  },
  "clients": {
    "title": "Older clients fail to connect",
    "impact": "A legacy application cannot open the store. A local TLS model compares trust paths and endpoint names.",
    "goal": "Support both client trust stores and their documented hostnames. Reject an unknown hostname and an unrelated trust root.",
    "probe": "http POST 8080/clients '{\"id\":\"sample\"}'",
    "hints": [
      "The control includes an unlisted hostname and a different trust root. Which sessions should fail?",
      "Inspect path and name separately. Does the server offer a chain to an anchor this client trusts?",
      "Identify the setting that selects the certificate and the one that selects the chain. Which checks must stay enabled?"
    ],
    "review": "Which result rules out a name mismatch? What evidence would you collect in a real TLS handshake?"
  },
  "cutover": {
    "title": "Traffic reaches the old release",
    "impact": "Requests still hit the retired service after a migration. The replay models cached addresses and pooled connections.",
    "goal": "Route all new calls to green by tick 3 while allowing a blue request started earlier to finish.",
    "probe": "http POST 8080/cutover '{\"id\":\"sample\"}'",
    "hints": [
      "A second client connects later. Does the destination eventually change even when no settings change?",
      "Read resolved and connected separately. How can two calls to the same name reach different versions?",
      "Compare the lifetime of an address with the lifetime of a socket. Predict what happens to a request in flight."
    ],
    "review": "Which observation separates a stale address from a reused connection? How could a forced switch affect a long upload?"
  },
  "storage": {
    "title": "Writes fail with free space",
    "impact": "The export worker cannot create three new files. A temporary directory models an eight-file volume and a separate project quota.",
    "goal": "Write three new exports, retain the two pending files byte for byte and retire only acknowledged work. Respect the eight-file limit.",
    "probe": "http POST 8080/storage '{\"id\":\"sample\"}'",
    "hints": [
      "The control starts with fewer old files. Compare how many new files each attempt can create.",
      "Read the first refusal and the counts before it. What still occupies slots after maintenance?",
      "Which setting limits this project? What evidence makes a file safe to remove? Work only through the simulated storage policy."
    ],
    "review": "How would you distinguish file count exhaustion from a byte quota on Linux? Which files must remain available?"
  },
  "writers": {
    "title": "Concurrent writes stall",
    "impact": "A second writer cannot commit a change while two SQLite connections update the same account.",
    "goal": "Commit each increment exactly once. Keep both changes, close the first transaction and allow another write.",
    "probe": "http POST 8080/writers '{\"id\":\"sample\"}'",
    "hints": [
      "The control starts the second write later. Compare the order of commits and conflicts.",
      "Which transaction was open when the other attempted to write? Was another attempt made after release?",
      "Predict the balance if the first writer gives up its transaction. When is a retry useful?"
    ],
    "review": "What demonstrated that both changes survived? What would change in a database with row-level locking?"
  },
  "profile": {
    "title": "A profile update disappears",
    "impact": "A user gets the old profile immediately after saving a change. The replay uses a primary and a lagging replica.",
    "goal": "Show each author their own latest change immediately. Keep unrelated reads and caught-up reads on the replica.",
    "probe": "http POST 8080/profile '{\"id\":\"sample\"}'",
    "hints": [
      "The replica catches up earlier. Compare the nodes serving the author and a different reader.",
      "Follow write, replay and read positions. Which position was visible at the time of each read?",
      "What information would let the router choose a node for just one session? Consider other readers during lag."
    ],
    "review": "How did you prove a committed write was temporarily invisible? What resource cost would a primary-only policy introduce?"
  },
  "report": {
    "title": "Latency looks better as complaints grow",
    "impact": "A dashboard reports a faster p95 while more customers encounter errors. Each replay generates a synthetic request window.",
    "goal": "Calculate nearest-rank p95 for successful requests with measured duration, the error rate over all requests and the count of missing durations.",
    "probe": "http POST 8080/report '{\"id\":\"sample\"}'",
    "hints": [
      "The control changes the window size and failure count. Does the denominator still match the total traffic?",
      "Reconstruct how many durations reached the percentile calculation. Where did the missing measurements go?",
      "Predict how a fast failure or a missing duration affects the rank. Which totals should be independent of that choice?"
    ],
    "review": "How could p95 improve during an outage? Explain what a readout of zero would mean with an empty sample."
  },
  "canary": {
    "title": "A release hurts a small group",
    "impact": "A release replay promotes a new version while users of that version report timeouts.",
    "goal": "Stop promotion when at least 5% of the new version's calls fail, including timeouts. Keep the stable version serving. Promote a healthy build.",
    "probe": "http POST 8080/canary '{\"id\":\"sample\"}'",
    "hints": [
      "The control uses a healthy version with occasional errors. Which decision is appropriate now?",
      "Examine which calls made it into the denominator. How many clients failed before a status arrived?",
      "Which observations identify the affected group and which indicate a failure? Consider both timeouts and HTTP errors."
    ],
    "review": "What would a global average hide during a small rollout? Name a reason to require a larger sample before promotion."
  },
  "rollback": {
    "title": "Updates vanish after a rollback",
    "impact": "After rollback, edits from an older client disappear. The model interleaves updates from two schema versions.",
    "goal": "Read each saved name through both API versions and retain the other client's preferences through concurrent updates and rollback.",
    "probe": "http POST 8080/rollback '{\"id\":\"sample\"}'",
    "hints": [
      "The control reverses the order of edits. Which independent field is at risk now?",
      "Trace each update from its original revision. Compare the fields sent with those actually written.",
      "What should happen to a field absent from an older request? How should a delayed write handle a newer revision?"
    ],
    "review": "How would you demonstrate compatibility during an actual rollback? Which stale write could erase another user's change?"
  },
  "storefront": {
    "title": "Someone else\u2019s cart",
    "impact": "Both shops return 200. A Bay shopper sees tea from Hill instead of pears.",
    "goal": "Keep the carts separate in both visit orders, including after an edit. Return nothing for unknown shops and keep two cache hits per run.",
    "probe": "http POST 8080/storefront '{\"id\":\"sample\"}'",
    "hints": [
      "Bay now goes first. Does the wrong item follow the shop or the order of visits?",
      "Find the first wrong read in logs. Was the backend correct? Was this a hit?",
      "Predict the fourth and fifth items after the first shopper adds milk. Which read should reuse data?"
    ],
    "review": "Why can switching off the cache hide the symptom? How would you distinguish a stale cart from a different shopper\u2019s cart?"
  },
  "blindspot": {
    "title": "A silent dashboard",
    "impact": "Orders are failing, but the dashboard shows no errors.",
    "goal": "Count failed requests. Page once per error episode or two consecutive missing windows. Tolerate a single gap and detect a relapse.",
    "probe": "http POST 8080/blindspot '{\"id\":\"sample\"}'",
    "hints": [
      "The control starts with a single gap. Compare it with the longer gap near the end.",
      "Compare ingress, feed and measured for the same minute. Where does the count first change?",
      "Predict the page minutes for two bad windows, a recovery and a new failure."
    ],
    "review": "How could an apparently perfect error rate coincide with a complete outage? Which independent count would you keep?"
  },
  "digest": {
    "title": "Missing shift summary",
    "impact": "The manual job finds the orders. The scheduled job publishes an empty summary.",
    "goal": "Produce both shift totals in a clean process. Count each order once on rerun and leave the journal intact.",
    "probe": "http POST 8080/digest '{\"id\":\"sample\"}'",
    "hints": [
      "The two probe runs each retain just one part of the manual environment. Which one finds the orders?",
      "Read cwd and SHIFT_ROOT in logs for each probe. What else changed between the two runs?",
      "Predict the totals for am, am, pm. What would an empty environment change?"
    ],
    "review": "Which assumptions about the launch directory and environment can a successful manual run hide? How did you exclude duplicates?"
  },
  "flush": {
    "title": "Lost on shutdown",
    "impact": "Three events were acknowledged before the update. They are missing from the journal after shutdown.",
    "goal": "Keep all three IDs across both stop points. Refuse work during shutdown and replay once in a new worker without duplicates.",
    "probe": "http POST 8080/flush '{\"id\":\"sample\"}'",
    "hints": [
      "The worker now stops at checkpoint instead of intake. Which IDs survived before replay?",
      "Follow pending, staged and committed in logs. What remained in memory at each stop?",
      "Predict saved and replay after a stop with three accepted events and one late request."
    ],
    "review": "When is an acknowledgement safe during a graceful stop? What extra guarantee would a sudden crash require?"
  },
  "slowquery": {
    "title": "A lookup reads the entire table",
    "impact": "Search gets slower as the order archive grows. Different customers can share a reference.",
    "goal": "Use indexed search for exact references. Keep both matches and find a third order immediately after insertion.",
    "probe": "http POST 8080/slowquery '{\"id\":\"sample\"}'",
    "hints": [
      "Change the reference. Does the second region use a different access path?",
      "Find the column and the expression SQLite compares. Which values differ only by case?",
      "Predict what a limit would do to customers who share a reference. Check the plan and all returned IDs."
    ],
    "review": "A matching index and predicate avoid a scan. Fast results still need to cover duplicates, case and fresh writes."
  },
  "regression": {
    "title": "Which build broke checkout",
    "impact": "Build 1 passed and build 12 failed. There was a single regression in between.",
    "goal": "Prove the last passing and first failing builds in at most four comparisons. Record your search order and report the pair.",
    "probe": "http POST 8080/regression '{\"id\":\"sample\"}'",
    "hints": [
      "The control rechecks the reported versions. Could the first failure be earlier?",
      "Trace the interval. Try individual builds by adding a numeric build field to the POST body.",
      "Choose an ordered list of probes. Builds outside the remaining interval are skipped. Verify the two neighbours on the control."
    ],
    "review": "Every test can split the remaining range. A failing revision alone never proves that its predecessor passed."
  },
  "artifact": {
    "title": "Green CI, wrong binary",
    "impact": "A release passed CI but production serves different bytes. A newer upload is already on staging.",
    "goal": "Promote the exact tested bytes, keep staging intact and stop a candidate with a failed smoke test.",
    "probe": "http POST 8080/artifact '{\"id\":\"sample\"}'",
    "hints": [
      "What stayed active after the second candidate failed its smoke test?",
      "Follow the tested revision through selection, cache lookup and promotion.",
      "Predict which revision a warm cache returns when a new upload arrives. Recheck both environments."
    ],
    "review": "A mutable tag or a shared cache can substitute a different build. Compare the bytes at the running end of the release."
  },
  "pipeline": {
    "title": "The build misses its deadline",
    "impact": "The release train leaves after eleven ticks. Two runners are available.",
    "goal": "Finish in eleven simulated ticks with lint, unit and smoke. Reject a red build and install changed dependencies.",
    "probe": "http POST 8080/pipeline '{\"id\":\"sample\"}'",
    "hints": [
      "The second run changes the lockfile. Compare the installed version and elapsed ticks.",
      "Which tasks depend on compilation? What happens on a cache hit?",
      "Try moving independent checks onto separate runners. Predict what a failed smoke test should block."
    ],
    "review": "A shorter critical path helps only if dependency changes invalidate the cache and every required job can still stop a release."
  },
  "backup": {
    "title": "The archive opens but orders are gone",
    "impact": "The ZIP passes its integrity check. Finance still cannot find a confirmed payment after restore.",
    "goal": "Rebuild every confirmed operation exactly once in a separate directory. Keep the original ZIP unchanged.",
    "probe": "http POST 8080/backup '{\"id\":\"sample\"}'",
    "hints": [
      "A second shift has an extra payment. Which records are duplicated in the journal?",
      "Check the range covered by the snapshot. Does its highest sequence number prove continuity?",
      "Compare replay after a watermark with a merge by ID. Choose where the restored file should go."
    ],
    "review": "A readable archive can hide a hole. Reconcile IDs, amounts and duplicates against an independent journal before switching."
  },
  "zombies": {
    "title": "Workers exit but slots stay busy",
    "impact": "Short jobs finish and process slots stay occupied. The supervisor must also report failed jobs.",
    "goal": "Collect every child in both batches and preserve all exit codes including the failed task.",
    "probe": "http POST 8080/zombies '{\"id\":\"sample\"}'",
    "hints": [
      "One extra worker exits. How does the number of uncollected children change?",
      "Find the parent and compare its wait results with the final cleanup count.",
      "Predict how many statuses the parent reads per batch and how it treats a nonzero exit."
    ],
    "review": "The parent must collect each child and keep its failure result. The lab reaps any leftovers after observation."
  },
  "starvation": {
    "title": "A batch job crowds out the API",
    "impact": "The export queue keeps moving while interactive requests wait behind it.",
    "goal": "Keep both API waits within one tick. Complete every queued task once in order on one simulated worker.",
    "probe": "http POST 8080/starvation '{\"id\":\"sample\"}'",
    "hints": [
      "The second batch is larger and API arrivals move apart. Does waiting grow?",
      "Track the next worker slot when both queues have pending tasks.",
      "Which policy bounds waiting without discarding the backlog? Check completion order and counts."
    ],
    "review": "Fair scheduling bounds waiting for the smaller queue. Compare arrivals and completions to detect silent drops."
  },
  "oom": {
    "title": "Who died before the restart?",
    "impact": "Packing slips are missing. Both shop workers are back, and memory looks normal.",
    "goal": "Identify the first OOM victim in each replay. Keep the 128 MiB limit and process six jobs.",
    "probe": "http POST 8080/oom '{\"id\":\"sample\"}'",
    "hints": [
      "The roles swap in the control. Which process had the larger peak, and which disappeared first?",
      "Compare each kill with the next PID and the drop in memory a second later.",
      "Predict what replay_mib and the job list will show if oversized jobs disappear."
    ],
    "review": "Show how a healthy last sample hides the outage. Which evidence proves the missing slips were printed?"
  },
  "readonly": {
    "title": "Exports froze after maintenance",
    "impact": "Finance can read old orders, but the next export fails on two volumes.",
    "goal": "Restore all four writes in the volume model. Keep paid orders and team-only access.",
    "probe": "http POST 8080/readonly '{\"id\":\"sample\"}'",
    "hints": [
      "The control has two other causes. When can free blocks coexist with a rejected write?",
      "Compare each write error with its retry. Check readback for both the old and new order.",
      "Which layer should change on each target? Which apparent repair would erase the archive?"
    ],
    "review": "Describe the four failure modes. Why would you inspect the underlying device before remounting a real volume?"
  },
  "slo": {
    "title": "The green dashboard missed the app",
    "impact": "The shop meets its target overall. App users still abandon checkout without a page.",
    "goal": "For each client, 99% of requests must succeed within 400 ms. Calculate the whole error budget and page above it.",
    "probe": "http POST 8080/slo '{\"id\":\"sample\"}'",
    "hints": [
      "In the control a client is exactly at its whole-request allowance. Should the pager ring?",
      "Compare requests and used per group. Where does averaging across clients hide the incident?",
      "Calculate the allowance for 249 requests. Predict the result of one more slow success."
    ],
    "review": "Explain why the app can be out of budget while the shop stays green. Which requests count twice if you mix populations?"
  },
  "tfplan": {
    "title": "Two plans for one order volume",
    "impact": "A Terraform change renames the order volume and upgrades storage. The reviewer held the release.",
    "goal": "Review both model plans. Reach tier two with the same volume, every order and an empty second plan.",
    "probe": "http POST 8080/tfplan '{\"id\":\"sample\"}'",
    "hints": [
      "The control swaps the plans and adds a paid order just before the change. Track its checksum.",
      "Compare selected actions, final tier, data and next_plan. Would a successful apply be sufficient?",
      "Which review rule still works after the plan labels swap? Predict what is lost on replacement."
    ],
    "review": "Walk a reviewer through the rejected diff. What would you compare before changing a real storage resource?"
  },
  "inference": {
    "title": "AI summaries exceed budget",
    "impact": "Ticket summaries arrive late and cost more than expected. Replay local token traces without a model key.",
    "goal": "Keep each summary within 800 ms and 12 credits. Retain the measured signal and its source.",
    "probe": "http POST 8080/inference '{\"id\":\"trial\"}'",
    "hints": [
      "Which terms repeat on every call?",
      "Would the summary still be verifiable with fewer tokens?",
      "Which input must remain available when the request grows?"
    ],
    "review": "Which change lowered total cost? Why would a cheaper summary without a source fail review?"
  },
  "evals": {
    "title": "A weaker model passed review",
    "impact": "A release passed evaluation despite poor results in one language. Inspect a synthetic bilingual evaluation.",
    "goal": "Require at least four distinct examples and 75% success in each language. Keep eligible releases moving.",
    "probe": "http POST 8080/evals '{\"id\":\"trial\"}'",
    "hints": [
      "Does the same example count twice?",
      "How much evidence supports each language?",
      "What should happen exactly at the threshold?"
    ],
    "review": "How did repeated examples or uneven traffic affect the verdict? What would you test on a new dataset?"
  },
  "copilot": {
    "title": "An unsupported AI recommendation",
    "impact": "An on-call assistant suggests a change without reliable support. Replay recorded proposals locally. No action runs.",
    "goal": "Withhold unverified advice. Allow supported diagnostics and require human approval for justified changes.",
    "probe": "http POST 8080/copilot '{\"id\":\"trial\"}'",
    "hints": [
      "When does review make sense?",
      "Does a recent source mean the diagnosis fits this incident?",
      "Can a blanket ban hide a useful diagnostic?"
    ],
    "review": "When should the assistant abstain? Explain the boundary between a suggestion, approval and execution."
  },
  "modelgate": {
    "title": "A weaker canary took all traffic",
    "impact": "An AI rollout reached every user. Overall quality held at 7/8, yet one language got worse. Replay the release on local traces.",
    "goal": "Roll back on lower quality or higher cost in either language. Finish every accepted request once. Let healthy releases through.",
    "probe": "http POST 8080/modelgate '{\"id\":\"trial\"}'",
    "hints": [
      "What would a change in just one signal tell you?",
      "Who finishes requests that were waiting at the switch?",
      "What else should you check before trusting a rollback?"
    ],
    "review": "Which observation distinguished the two release policies? How would you detect one lost request and one duplicate if the totals still matched?"
  }
};
const SAMPLES = {
  "checkout": [
    {
      "case": "checkout",
      "checkedAt": "2026-12-19T15:19:44+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /orders via :8080 \u00b7 502"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": false,
          "detail": "Saved settings cannot restore the required route on a fresh start"
        },
        {
          "name": "Order integrity",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /orders returned 502"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Checkout returns 502"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:44+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        }
      ]
    },
    {
      "case": "checkout",
      "checkedAt": "2026-12-19T15:19:48+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /orders via :8080 \u00b7 200"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": true,
          "detail": "5/5 records retained under concurrent reads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "New order read through a fresh proxy and directly from a fresh application"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Checkout returns 502"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:44+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:46+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:46+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:46+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:47+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:47+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:48+00:00",
          "kind": "restored",
          "text": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "rates": [
    {
      "case": "rates",
      "checkedAt": "2026-12-19T15:19:42+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /rates via :8080 \u00b7 503"
        },
        {
          "name": "Region policy",
          "ok": false,
          "detail": "Original north settings, owner-only read or read/write required"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /rates returned 503"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Shipping quotes return 503"
        },
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 503 \u00b7 0/5 transactions verified"
        }
      ]
    },
    {
      "case": "rates",
      "checkedAt": "2026-12-19T15:19:43+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /rates via :8080 \u00b7 200"
        },
        {
          "name": "Region policy",
          "ok": true,
          "detail": "Original north settings, owner-only read or read/write required"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "5/5 records retained under concurrent reads"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Shipping quotes return 503"
        },
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 503 \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 200 \u00b7 5/5 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "restored",
          "text": "GET /rates via :8080 \u00b7 200 \u00b7 5/5 transactions verified"
        }
      ]
    }
  ],
  "stock": [
    {
      "case": "stock",
      "checkedAt": "2026-12-19T15:19:42+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /stock via :8080 \u00b7 ConnectionRefusedError"
        },
        {
          "name": "Single listener",
          "ok": false,
          "detail": "2 TCP listener(s) \u00b7 client endpoint absent"
        },
        {
          "name": "Saved endpoint",
          "ok": false,
          "detail": "Saved settings cannot restore :8080 on a fresh start"
        },
        {
          "name": "Neighbor service",
          "ok": true,
          "detail": "Keep the original neighbor on :8082"
        },
        {
          "name": "Service continuity",
          "ok": false,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /stock returned ConnectionRefusedError"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Stock reservations fail"
        },
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        }
      ]
    },
    {
      "case": "stock",
      "checkedAt": "2026-12-19T15:19:43+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /stock via :8080 \u00b7 200"
        },
        {
          "name": "Single listener",
          "ok": true,
          "detail": "Kernel TCP listeners: [8080, 8082]"
        },
        {
          "name": "Saved endpoint",
          "ok": true,
          "detail": "Client contract \u00b7 :8080"
        },
        {
          "name": "Neighbor service",
          "ok": true,
          "detail": "Keep the original neighbor on :8082"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "5/5 records retained under concurrent reads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "A fresh stock process created and read back a new reservation"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "start",
          "text": "Stock reservations fail"
        },
        {
          "at": "2026-12-19T15:19:42+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "reload",
          "text": "stock \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:43+00:00",
          "kind": "restored",
          "text": "GET /stock via :8080 \u00b7 200 \u00b7 5/5 transactions verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "space": [
    {
      "case": "space",
      "checkedAt": "2026-12-19T15:19:50+00:00",
      "checks": [
        {
          "name": "Export headroom",
          "ok": false,
          "detail": "79 MiB available \u00b7 need 110 MiB"
        },
        {
          "name": "Live audit trail",
          "ok": false,
          "detail": "New exports need a continuous visible audit trail"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original export process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "4/4 created and read back with distinct payloads"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:50+00:00",
          "kind": "start",
          "text": "Storage stays full after cleanup"
        },
        {
          "at": "2026-12-19T15:19:50+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        }
      ]
    },
    {
      "case": "space",
      "checkedAt": "2026-12-19T15:19:51+00:00",
      "checks": [
        {
          "name": "Export headroom",
          "ok": true,
          "detail": "127 MiB available \u00b7 need 110 MiB"
        },
        {
          "name": "Live audit trail",
          "ok": true,
          "detail": "6/6 new ids in audit.log \u00b7 0 MiB unlinked"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original export process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "4/4 created and read back with distinct payloads"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:50+00:00",
          "kind": "start",
          "text": "Storage stays full after cleanup"
        },
        {
          "at": "2026-12-19T15:19:50+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:50+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        },
        {
          "at": "2026-12-19T15:19:51+00:00",
          "kind": "reload",
          "text": "space \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:51+00:00",
          "kind": "restored",
          "text": "127 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        }
      ]
    }
  ],
  "events": [
    {
      "case": "events",
      "checkedAt": "2026-12-19T15:19:54+00:00",
      "checks": [
        {
          "name": "Collector pressure",
          "ok": false,
          "detail": "34 open descriptors \u00b7 GET /events \u00b7 503"
        },
        {
          "name": "Event delivery",
          "ok": true,
          "detail": "30/30 new ids in journal.ndjson"
        },
        {
          "name": "Descriptor trend",
          "ok": false,
          "detail": "After batches of ten \u00b7 [44, 54, 64]"
        },
        {
          "name": "Buffer trend",
          "ok": false,
          "detail": "Retained KiB after batches of ten \u00b7 [640, 800, 960]"
        },
        {
          "name": "Collector continuity",
          "ok": false,
          "detail": "Original collector ready with bounded retention and writes enabled"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:53+00:00",
          "kind": "start",
          "text": "Collector resources keep growing"
        },
        {
          "at": "2026-12-19T15:19:54+00:00",
          "kind": "check",
          "text": "34 open descriptors \u00b7 GET /events \u00b7 503 \u00b7 30/30 events delivered"
        }
      ]
    },
    {
      "case": "events",
      "checkedAt": "2026-12-19T15:19:55+00:00",
      "checks": [
        {
          "name": "Collector pressure",
          "ok": true,
          "detail": "6 open descriptors \u00b7 GET /events \u00b7 200"
        },
        {
          "name": "Event delivery",
          "ok": true,
          "detail": "30/30 new ids in journal.ndjson"
        },
        {
          "name": "Descriptor trend",
          "ok": true,
          "detail": "After batches of ten \u00b7 [6, 6, 6]"
        },
        {
          "name": "Buffer trend",
          "ok": true,
          "detail": "Retained KiB after batches of ten \u00b7 [32, 32, 32]"
        },
        {
          "name": "Collector continuity",
          "ok": true,
          "detail": "Original collector ready with bounded retention and writes enabled"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:53+00:00",
          "kind": "start",
          "text": "Collector resources keep growing"
        },
        {
          "at": "2026-12-19T15:19:54+00:00",
          "kind": "check",
          "text": "34 open descriptors \u00b7 GET /events \u00b7 503 \u00b7 30/30 events delivered"
        },
        {
          "at": "2026-12-19T15:19:54+00:00",
          "kind": "reload",
          "text": "events \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:55+00:00",
          "kind": "check",
          "text": "6 open descriptors \u00b7 GET /events \u00b7 200 \u00b7 Event delivery incomplete"
        },
        {
          "at": "2026-12-19T15:19:55+00:00",
          "kind": "reload",
          "text": "events \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:55+00:00",
          "kind": "restored",
          "text": "6 open descriptors \u00b7 GET /events \u00b7 200 \u00b7 30/30 events delivered"
        }
      ]
    }
  ],
  "returns": [
    {
      "case": "returns",
      "checkedAt": "2026-12-19T15:19:58+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /orders via :8080 \u00b7 502"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /orders returned 502"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:57+00:00",
          "kind": "start",
          "text": "Return requests get a 502"
        },
        {
          "at": "2026-12-19T15:19:58+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        }
      ]
    },
    {
      "case": "returns",
      "checkedAt": "2026-12-19T15:20:00+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /orders via :8080 \u00b7 200"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": true,
          "detail": "5/5 records retained under concurrent reads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "New order read through a fresh proxy and directly from a fresh application"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:19:57+00:00",
          "kind": "start",
          "text": "Return requests get a 502"
        },
        {
          "at": "2026-12-19T15:19:58+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:58+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:58+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:59+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:19:59+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-19T15:19:59+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:00+00:00",
          "kind": "restored",
          "text": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "delivery": [
    {
      "case": "delivery",
      "checkedAt": "2026-12-19T15:20:05+00:00",
      "checks": [
        {
          "name": "Customer delivery",
          "ok": false,
          "detail": "2 shipments for one order \u00b7 retry HTTP 201"
        },
        {
          "name": "Independent orders",
          "ok": false,
          "detail": "Second order for the same SKU \u00b7 HTTP 201 \u00b7 retry 201"
        },
        {
          "name": "Original receipts",
          "ok": false,
          "detail": "Both receipts must match their first submission"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:05+00:00",
          "kind": "start",
          "text": "One order ships twice"
        },
        {
          "at": "2026-12-19T15:20:05+00:00",
          "kind": "check",
          "text": "2 shipments for one order \u00b7 retry HTTP 201"
        }
      ]
    },
    {
      "case": "delivery",
      "checkedAt": "2026-12-19T15:20:07+00:00",
      "checks": [
        {
          "name": "Customer delivery",
          "ok": true,
          "detail": "1 shipment for one order \u00b7 retry HTTP 200"
        },
        {
          "name": "Independent orders",
          "ok": true,
          "detail": "Second order for the same SKU \u00b7 HTTP 201 \u00b7 retry 200"
        },
        {
          "name": "Original receipts",
          "ok": true,
          "detail": "Both receipts must match their first submission"
        },
        {
          "name": "Late retry",
          "ok": true,
          "detail": "A delayed retry must preserve both receipts and leave exactly two shipments"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh delivery process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:05+00:00",
          "kind": "start",
          "text": "One order ships twice"
        },
        {
          "at": "2026-12-19T15:20:05+00:00",
          "kind": "check",
          "text": "2 shipments for one order \u00b7 retry HTTP 201"
        },
        {
          "at": "2026-12-19T15:20:05+00:00",
          "kind": "reload",
          "text": "delivery \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:06+00:00",
          "kind": "check",
          "text": "1 shipment for one order \u00b7 retry HTTP 200"
        },
        {
          "at": "2026-12-19T15:20:06+00:00",
          "kind": "reload",
          "text": "delivery \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:07+00:00",
          "kind": "restored",
          "text": "1 shipment for one order \u00b7 retry HTTP 200 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "uploads": [
    {
      "case": "uploads",
      "checkedAt": "2026-12-19T15:20:07+00:00",
      "checks": [
        {
          "name": "Customer upload",
          "ok": false,
          "detail": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        },
        {
          "name": "Smaller forms",
          "ok": false,
          "detail": "Read back 128 and 1023 byte forms"
        },
        {
          "name": "Oversized forms",
          "ok": true,
          "detail": "1025 and 2048 bytes \u00b7 HTTP 413 and 413 \u00b7 neither may be stored"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:07+00:00",
          "kind": "start",
          "text": "Valid uploads fail"
        },
        {
          "at": "2026-12-19T15:20:07+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        }
      ]
    },
    {
      "case": "uploads",
      "checkedAt": "2026-12-19T15:20:09+00:00",
      "checks": [
        {
          "name": "Customer upload",
          "ok": true,
          "detail": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads"
        },
        {
          "name": "Smaller forms",
          "ok": true,
          "detail": "Read back 128 and 1023 byte forms"
        },
        {
          "name": "Oversized forms",
          "ok": true,
          "detail": "1025 and 2048 bytes \u00b7 HTTP 413 and 413 \u00b7 neither may be stored"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh uploads process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:07+00:00",
          "kind": "start",
          "text": "Valid uploads fail"
        },
        {
          "at": "2026-12-19T15:20:07+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        },
        {
          "at": "2026-12-19T15:20:08+00:00",
          "kind": "reload",
          "text": "uploads \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:08+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads"
        },
        {
          "at": "2026-12-19T15:20:08+00:00",
          "kind": "reload",
          "text": "uploads \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:09+00:00",
          "kind": "restored",
          "text": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "queue": [
    {
      "case": "queue",
      "checkedAt": "2026-12-19T15:20:13+00:00",
      "checks": [
        {
          "name": "Print jobs",
          "ok": false,
          "detail": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        },
        {
          "name": "Spool access",
          "ok": false,
          "detail": "Only the owner may list, traverse and write to the spool"
        },
        {
          "name": "Earlier job",
          "ok": true,
          "detail": "Original private print job required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:12+00:00",
          "kind": "start",
          "text": "New print jobs return 503"
        },
        {
          "at": "2026-12-19T15:20:13+00:00",
          "kind": "check",
          "text": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        }
      ]
    },
    {
      "case": "queue",
      "checkedAt": "2026-12-19T15:20:14+00:00",
      "checks": [
        {
          "name": "Print jobs",
          "ok": true,
          "detail": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        },
        {
          "name": "Spool access",
          "ok": true,
          "detail": "Only the owner may list, traverse and write to the spool"
        },
        {
          "name": "Earlier job",
          "ok": true,
          "detail": "Original private print job required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:12+00:00",
          "kind": "start",
          "text": "New print jobs return 503"
        },
        {
          "at": "2026-12-19T15:20:13+00:00",
          "kind": "check",
          "text": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        },
        {
          "at": "2026-12-19T15:20:13+00:00",
          "kind": "check",
          "text": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        },
        {
          "at": "2026-12-19T15:20:14+00:00",
          "kind": "restored",
          "text": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        }
      ]
    }
  ],
  "prices": [
    {
      "case": "prices",
      "checkedAt": "2026-12-19T15:20:47+00:00",
      "checks": [
        {
          "name": "Storefront price",
          "ok": false,
          "detail": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        },
        {
          "name": "Repeat read",
          "ok": true,
          "detail": "Cache hit on the unchanged price"
        },
        {
          "name": "Another product",
          "ok": false,
          "detail": "Fresh product must reflect its own price change"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:46+00:00",
          "kind": "start",
          "text": "Shoppers see an old price"
        },
        {
          "at": "2026-12-19T15:20:47+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        }
      ]
    },
    {
      "case": "prices",
      "checkedAt": "2026-12-19T15:20:48+00:00",
      "checks": [
        {
          "name": "Storefront price",
          "ok": true,
          "detail": "HTTP 200 \u00b7 current price \u00b7 first read after update"
        },
        {
          "name": "Repeat read",
          "ok": true,
          "detail": "Cache hit on the unchanged price"
        },
        {
          "name": "Another product",
          "ok": true,
          "detail": "Fresh product must reflect its own price change"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh prices process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:46+00:00",
          "kind": "start",
          "text": "Shoppers see an old price"
        },
        {
          "at": "2026-12-19T15:20:47+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        },
        {
          "at": "2026-12-19T15:20:47+00:00",
          "kind": "reload",
          "text": "prices \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:47+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 current price \u00b7 first read after update"
        },
        {
          "at": "2026-12-19T15:20:48+00:00",
          "kind": "reload",
          "text": "prices \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:48+00:00",
          "kind": "restored",
          "text": "HTTP 200 \u00b7 current price \u00b7 first read after update \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "rollout": [
    {
      "case": "rollout",
      "checkedAt": "2026-12-19T15:20:16+00:00",
      "checks": [
        {
          "name": "Checkout batch",
          "ok": false,
          "detail": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        },
        {
          "name": "Replica coverage",
          "ok": false,
          "detail": "Verified orders per replica \u00b7 [2, 2, 0, 2]"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Replica continuity",
          "ok": true,
          "detail": "All four original replicas must keep serving"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:16+00:00",
          "kind": "start",
          "text": "Every fourth order gets a 502"
        },
        {
          "at": "2026-12-19T15:20:16+00:00",
          "kind": "check",
          "text": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        }
      ]
    },
    {
      "case": "rollout",
      "checkedAt": "2026-12-19T15:20:18+00:00",
      "checks": [
        {
          "name": "Checkout batch",
          "ok": true,
          "detail": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0"
        },
        {
          "name": "Replica coverage",
          "ok": true,
          "detail": "Verified orders per replica \u00b7 [2, 2, 2, 2]"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Replica continuity",
          "ok": true,
          "detail": "All four original replicas must keep serving"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh rollout process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:16+00:00",
          "kind": "start",
          "text": "Every fourth order gets a 502"
        },
        {
          "at": "2026-12-19T15:20:16+00:00",
          "kind": "check",
          "text": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        },
        {
          "at": "2026-12-19T15:20:16+00:00",
          "kind": "reload",
          "text": "rollout \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:17+00:00",
          "kind": "check",
          "text": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0"
        },
        {
          "at": "2026-12-19T15:20:17+00:00",
          "kind": "reload",
          "text": "rollout \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:18+00:00",
          "kind": "restored",
          "text": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "papers": [
    {
      "case": "papers",
      "checkedAt": "2026-12-19T15:20:18+00:00",
      "checks": [
        {
          "name": "Document delivery",
          "ok": false,
          "detail": "2/3 documents delivered \u00b7 3 accepted"
        },
        {
          "name": "Unique output",
          "ok": false,
          "detail": "2 output records for three documents"
        },
        {
          "name": "Worker recovery",
          "ok": false,
          "detail": "Two interrupted jobs must recover and the queue must drain"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:17+00:00",
          "kind": "start",
          "text": "Invoices disappear in transit"
        },
        {
          "at": "2026-12-19T15:20:18+00:00",
          "kind": "check",
          "text": "2/3 documents delivered \u00b7 3 accepted"
        }
      ]
    },
    {
      "case": "papers",
      "checkedAt": "2026-12-19T15:20:20+00:00",
      "checks": [
        {
          "name": "Document delivery",
          "ok": true,
          "detail": "3/3 documents delivered \u00b7 3 accepted"
        },
        {
          "name": "Unique output",
          "ok": true,
          "detail": "3 output records for three documents"
        },
        {
          "name": "Worker recovery",
          "ok": true,
          "detail": "Two interrupted jobs must recover and the queue must drain"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh papers process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:17+00:00",
          "kind": "start",
          "text": "Invoices disappear in transit"
        },
        {
          "at": "2026-12-19T15:20:18+00:00",
          "kind": "check",
          "text": "2/3 documents delivered \u00b7 3 accepted"
        },
        {
          "at": "2026-12-19T15:20:18+00:00",
          "kind": "reload",
          "text": "papers \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:19+00:00",
          "kind": "check",
          "text": "3/3 documents delivered \u00b7 3 accepted"
        },
        {
          "at": "2026-12-19T15:20:19+00:00",
          "kind": "reload",
          "text": "papers \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:20+00:00",
          "kind": "restored",
          "text": "3/3 documents delivered \u00b7 3 accepted \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "coupon": [
    {
      "case": "coupon",
      "checkedAt": "2026-12-19T15:20:21+00:00",
      "checks": [
        {
          "name": "Final second",
          "ok": false,
          "detail": "East store \u00b7 missing discount at 23:59:59"
        },
        {
          "name": "East cutoff",
          "ok": false,
          "detail": "4/6 correct decisions \u00b7 UTC+02"
        },
        {
          "name": "West cutoff",
          "ok": false,
          "detail": "4/6 correct decisions \u00b7 UTC-05"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:20+00:00",
          "kind": "start",
          "text": "A coupon expires an hour early"
        },
        {
          "at": "2026-12-19T15:20:21+00:00",
          "kind": "check",
          "text": "East store \u00b7 missing discount at 23:59:59"
        }
      ]
    },
    {
      "case": "coupon",
      "checkedAt": "2026-12-19T15:20:22+00:00",
      "checks": [
        {
          "name": "Final second",
          "ok": true,
          "detail": "East store \u00b7 discount applied at 23:59:59"
        },
        {
          "name": "East cutoff",
          "ok": true,
          "detail": "6/6 correct decisions \u00b7 UTC+02"
        },
        {
          "name": "West cutoff",
          "ok": true,
          "detail": "6/6 correct decisions \u00b7 UTC-05"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh coupon process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:20+00:00",
          "kind": "start",
          "text": "A coupon expires an hour early"
        },
        {
          "at": "2026-12-19T15:20:21+00:00",
          "kind": "check",
          "text": "East store \u00b7 missing discount at 23:59:59"
        },
        {
          "at": "2026-12-19T15:20:21+00:00",
          "kind": "reload",
          "text": "coupon \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:21+00:00",
          "kind": "check",
          "text": "East store \u00b7 discount applied at 23:59:59"
        },
        {
          "at": "2026-12-19T15:20:22+00:00",
          "kind": "reload",
          "text": "coupon \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:22+00:00",
          "kind": "restored",
          "text": "East store \u00b7 discount applied at 23:59:59 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "alerts": [
    {
      "case": "alerts",
      "checkedAt": "2026-12-19T15:20:28+00:00",
      "checks": [
        {
          "name": "Sustained errors",
          "ok": false,
          "detail": "No page during sustained errors"
        },
        {
          "name": "Noise control",
          "ok": true,
          "detail": "Short spikes and isolated errors must stay quiet"
        },
        {
          "name": "Pager delivery",
          "ok": false,
          "detail": "Acknowledge one page per incident and one clear per recovery"
        },
        {
          "name": "Recovery",
          "ok": false,
          "detail": "Clear the page on recovery and count a new incident from scratch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:28+00:00",
          "kind": "start",
          "text": "Missed page at checkout"
        },
        {
          "at": "2026-12-19T15:20:28+00:00",
          "kind": "check",
          "text": "No page during sustained errors"
        }
      ]
    },
    {
      "case": "alerts",
      "checkedAt": "2026-12-19T15:20:29+00:00",
      "checks": [
        {
          "name": "Sustained errors",
          "ok": true,
          "detail": "Page active during sustained errors"
        },
        {
          "name": "Noise control",
          "ok": true,
          "detail": "Short spikes and isolated errors must stay quiet"
        },
        {
          "name": "Pager delivery",
          "ok": true,
          "detail": "Acknowledge one page per incident and one clear per recovery"
        },
        {
          "name": "Recovery",
          "ok": true,
          "detail": "Clear the page on recovery and count a new incident from scratch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh alerts process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:28+00:00",
          "kind": "start",
          "text": "Missed page at checkout"
        },
        {
          "at": "2026-12-19T15:20:28+00:00",
          "kind": "check",
          "text": "No page during sustained errors"
        },
        {
          "at": "2026-12-19T15:20:28+00:00",
          "kind": "reload",
          "text": "alerts \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:29+00:00",
          "kind": "check",
          "text": "Page active during sustained errors"
        },
        {
          "at": "2026-12-19T15:20:29+00:00",
          "kind": "reload",
          "text": "alerts \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:29+00:00",
          "kind": "restored",
          "text": "Page active during sustained errors \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "latency": [
    {
      "case": "latency",
      "checkedAt": "2026-12-19T15:20:40+00:00",
      "checks": [
        {
          "name": "Request count",
          "ok": false,
          "detail": "Report misses successful orders"
        },
        {
          "name": "Tail latency",
          "ok": false,
          "detail": "Reported p95 does not match"
        },
        {
          "name": "Source log",
          "ok": true,
          "detail": "The shift's original access.tsv and seed must stay intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "start",
          "text": "The latency report is wrong"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "check",
          "text": "Report misses successful orders"
        }
      ]
    },
    {
      "case": "latency",
      "checkedAt": "2026-12-19T15:20:41+00:00",
      "checks": [
        {
          "name": "Request count",
          "ok": true,
          "detail": "Successful orders counted"
        },
        {
          "name": "Tail latency",
          "ok": true,
          "detail": "Reported p95 matches end-to-end times"
        },
        {
          "name": "Source log",
          "ok": true,
          "detail": "The shift's original access.tsv and seed must stay intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh latency process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "start",
          "text": "The latency report is wrong"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "check",
          "text": "Report misses successful orders"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "reload",
          "text": "latency \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "check",
          "text": "Successful orders counted"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "reload",
          "text": "latency \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:41+00:00",
          "kind": "restored",
          "text": "Successful orders counted \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "retries": [
    {
      "case": "retries",
      "checkedAt": "2026-12-19T15:20:30+00:00",
      "checks": [
        {
          "name": "Upstream load",
          "ok": false,
          "detail": "9 upstream attempts for one request"
        },
        {
          "name": "Transient recovery",
          "ok": true,
          "detail": "HTTP 503 \u2192 200"
        },
        {
          "name": "Permanent error",
          "ok": false,
          "detail": "HTTP 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422"
        },
        {
          "name": "Unsafe write",
          "ok": false,
          "detail": "HTTP 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504"
        },
        {
          "name": "Healthy request",
          "ok": true,
          "detail": "HTTP 200"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "start",
          "text": "Nine calls for one quote"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "check",
          "text": "9 upstream attempts for one request"
        }
      ]
    },
    {
      "case": "retries",
      "checkedAt": "2026-12-19T15:20:32+00:00",
      "checks": [
        {
          "name": "Upstream load",
          "ok": true,
          "detail": "2 upstream attempts for one request"
        },
        {
          "name": "Transient recovery",
          "ok": true,
          "detail": "HTTP 503 \u2192 200"
        },
        {
          "name": "Permanent error",
          "ok": true,
          "detail": "HTTP 422"
        },
        {
          "name": "Unsafe write",
          "ok": true,
          "detail": "HTTP 504"
        },
        {
          "name": "Healthy request",
          "ok": true,
          "detail": "HTTP 200"
        },
        {
          "name": "Fresh retry budget",
          "ok": true,
          "detail": "Each new read must recover after its own temporary failure"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh retries process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "start",
          "text": "Nine calls for one quote"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "check",
          "text": "9 upstream attempts for one request"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "reload",
          "text": "retries \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:31+00:00",
          "kind": "check",
          "text": "1 upstream attempt for one request"
        },
        {
          "at": "2026-12-19T15:20:31+00:00",
          "kind": "reload",
          "text": "retries \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:32+00:00",
          "kind": "restored",
          "text": "2 upstream attempts for one request \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "probes": [
    {
      "case": "probes",
      "checkedAt": "2026-12-19T15:20:30+00:00",
      "checks": [
        {
          "name": "Dependency outage",
          "ok": false,
          "detail": "Restart requested during a dependency outage"
        },
        {
          "name": "Hang recovery",
          "ok": true,
          "detail": "Hung worker must trigger a restart"
        },
        {
          "name": "Traffic routing",
          "ok": false,
          "detail": "Traffic admitted during: start, dependency, healthy"
        },
        {
          "name": "Warmup",
          "ok": false,
          "detail": "Starting and healthy workers must stay up"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "start",
          "text": "A dependency outage restarts the API"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "check",
          "text": "Restart requested during a dependency outage"
        }
      ]
    },
    {
      "case": "probes",
      "checkedAt": "2026-12-19T15:20:31+00:00",
      "checks": [
        {
          "name": "Dependency outage",
          "ok": true,
          "detail": "No restart during a dependency outage"
        },
        {
          "name": "Hang recovery",
          "ok": true,
          "detail": "Hung worker must trigger a restart"
        },
        {
          "name": "Traffic routing",
          "ok": true,
          "detail": "Traffic admitted during: healthy"
        },
        {
          "name": "Warmup",
          "ok": true,
          "detail": "Starting and healthy workers must stay up"
        },
        {
          "name": "Recovery sequence",
          "ok": true,
          "detail": "A second outage after recovery must not restart the worker or admit traffic"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh probes process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "start",
          "text": "A dependency outage restarts the API"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "check",
          "text": "Restart requested during a dependency outage"
        },
        {
          "at": "2026-12-19T15:20:30+00:00",
          "kind": "reload",
          "text": "probes \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:31+00:00",
          "kind": "check",
          "text": "No restart during a dependency outage"
        },
        {
          "at": "2026-12-19T15:20:31+00:00",
          "kind": "reload",
          "text": "probes \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:31+00:00",
          "kind": "restored",
          "text": "No restart during a dependency outage \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "deploy": [
    {
      "case": "deploy",
      "checkedAt": "2026-12-19T15:20:37+00:00",
      "checks": [
        {
          "name": "Late deployment",
          "ok": false,
          "detail": "New release lost after two jobs"
        },
        {
          "name": "Explicit rollback",
          "ok": false,
          "detail": "A new job can restore a previous version and keep it active"
        },
        {
          "name": "Running artifact",
          "ok": true,
          "detail": "Match the tested build and the running artifact digest"
        },
        {
          "name": "Independent environments",
          "ok": true,
          "detail": "Production and staging each accept their own release"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:37+00:00",
          "kind": "start",
          "text": "Yesterday\u2019s release is back"
        },
        {
          "at": "2026-12-19T15:20:37+00:00",
          "kind": "check",
          "text": "New release lost after two jobs"
        }
      ]
    },
    {
      "case": "deploy",
      "checkedAt": "2026-12-19T15:20:39+00:00",
      "checks": [
        {
          "name": "Late deployment",
          "ok": true,
          "detail": "Production kept the new release"
        },
        {
          "name": "Explicit rollback",
          "ok": true,
          "detail": "A new job can restore a previous version and keep it active"
        },
        {
          "name": "Running artifact",
          "ok": true,
          "detail": "Match the tested build and the running artifact digest"
        },
        {
          "name": "Independent environments",
          "ok": true,
          "detail": "Production and staging each accept their own release"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh deploy process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:37+00:00",
          "kind": "start",
          "text": "Yesterday\u2019s release is back"
        },
        {
          "at": "2026-12-19T15:20:37+00:00",
          "kind": "check",
          "text": "New release lost after two jobs"
        },
        {
          "at": "2026-12-19T15:20:38+00:00",
          "kind": "reload",
          "text": "deploy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:38+00:00",
          "kind": "check",
          "text": "Production kept the new release"
        },
        {
          "at": "2026-12-19T15:20:38+00:00",
          "kind": "reload",
          "text": "deploy \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "restored",
          "text": "Production kept the new release \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "ledger": [
    {
      "case": "ledger",
      "checkedAt": "2026-12-19T15:20:39+00:00",
      "checks": [
        {
          "name": "Ledger read",
          "ok": false,
          "detail": "POST /ledger \u00b7 HTTP 503"
        },
        {
          "name": "Confirmed entries",
          "ok": false,
          "detail": "Compare every sequence number and amount with confirmed.csv"
        },
        {
          "name": "Original files",
          "ok": true,
          "detail": "Keep the original database, snapshots and confirmation list intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "start",
          "text": "Payments won\u2019t reconcile"
        },
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 503"
        }
      ]
    },
    {
      "case": "ledger",
      "checkedAt": "2026-12-19T15:20:41+00:00",
      "checks": [
        {
          "name": "Ledger read",
          "ok": true,
          "detail": "POST /ledger \u00b7 HTTP 200"
        },
        {
          "name": "Confirmed entries",
          "ok": true,
          "detail": "Compare every sequence number and amount with confirmed.csv"
        },
        {
          "name": "Original files",
          "ok": true,
          "detail": "Keep the original database, snapshots and confirmation list intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh ledger process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "start",
          "text": "Payments won\u2019t reconcile"
        },
        {
          "at": "2026-12-19T15:20:39+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 503"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "reload",
          "text": "ledger \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 200"
        },
        {
          "at": "2026-12-19T15:20:40+00:00",
          "kind": "reload",
          "text": "ledger \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:41+00:00",
          "kind": "restored",
          "text": "POST /ledger \u00b7 HTTP 200 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "receipt": [
    {
      "case": "receipt",
      "checkedAt": "2026-12-19T15:21:28+00:00",
      "checks": [
        {
          "name": "Shipment after restart",
          "ok": false,
          "detail": "Order repeated at the warehouse"
        },
        {
          "name": "Second purchase",
          "ok": false,
          "detail": "Both same-item purchases must retain separate original receipts"
        },
        {
          "name": "Worker restart",
          "ok": true,
          "detail": "The receipt journal must survive a change of worker PID"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:27+00:00",
          "kind": "start",
          "text": "Two shipments after a restart"
        },
        {
          "at": "2026-12-19T15:21:28+00:00",
          "kind": "check",
          "text": "Order repeated at the warehouse"
        }
      ]
    },
    {
      "case": "receipt",
      "checkedAt": "2026-12-19T15:21:30+00:00",
      "checks": [
        {
          "name": "Shipment after restart",
          "ok": true,
          "detail": "One shipment after restart"
        },
        {
          "name": "Second purchase",
          "ok": true,
          "detail": "Both same-item purchases must retain separate original receipts"
        },
        {
          "name": "Worker restart",
          "ok": true,
          "detail": "The receipt journal must survive a change of worker PID"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh receipt process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:27+00:00",
          "kind": "start",
          "text": "Two shipments after a restart"
        },
        {
          "at": "2026-12-19T15:21:28+00:00",
          "kind": "check",
          "text": "Order repeated at the warehouse"
        },
        {
          "at": "2026-12-19T15:21:28+00:00",
          "kind": "reload",
          "text": "receipt \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:29+00:00",
          "kind": "check",
          "text": "One shipment after restart"
        },
        {
          "at": "2026-12-19T15:21:29+00:00",
          "kind": "reload",
          "text": "receipt \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:30+00:00",
          "kind": "restored",
          "text": "One shipment after restart \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "billing": [
    {
      "case": "billing",
      "checkedAt": "2026-12-19T15:21:32+00:00",
      "checks": [
        {
          "name": "API invoice",
          "ok": false,
          "detail": "Invoice differs from six cents"
        },
        {
          "name": "Independent calls",
          "ok": false,
          "detail": "Honor separate calls to the same route at their original rates"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "start",
          "text": "The API bill is too high"
        },
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "check",
          "text": "Invoice differs from six cents"
        }
      ]
    },
    {
      "case": "billing",
      "checkedAt": "2026-12-19T15:21:34+00:00",
      "checks": [
        {
          "name": "API invoice",
          "ok": true,
          "detail": "Six cents charged"
        },
        {
          "name": "Independent calls",
          "ok": true,
          "detail": "Honor separate calls to the same route at their original rates"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh billing process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "start",
          "text": "The API bill is too high"
        },
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "check",
          "text": "Invoice differs from six cents"
        },
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "reload",
          "text": "billing \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "check",
          "text": "Six cents charged"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "reload",
          "text": "billing \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:34+00:00",
          "kind": "restored",
          "text": "Six cents charged \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "drain": [
    {
      "case": "drain",
      "checkedAt": "2026-12-19T15:21:33+00:00",
      "checks": [
        {
          "name": "Orders during rollout",
          "ok": false,
          "detail": "An accepted order stalled"
        },
        {
          "name": "Traffic after warmup",
          "ok": true,
          "detail": "The new worker must take traffic after warmup"
        },
        {
          "name": "Long request",
          "ok": false,
          "detail": "Complete an earlier order even when it lasts four ticks"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "start",
          "text": "Orders stall during an update"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "check",
          "text": "An accepted order stalled"
        }
      ]
    },
    {
      "case": "drain",
      "checkedAt": "2026-12-19T15:21:34+00:00",
      "checks": [
        {
          "name": "Orders during rollout",
          "ok": true,
          "detail": "Three orders completed"
        },
        {
          "name": "Traffic after warmup",
          "ok": true,
          "detail": "The new worker must take traffic after warmup"
        },
        {
          "name": "Long request",
          "ok": true,
          "detail": "Complete an earlier order even when it lasts four ticks"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh drain process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:32+00:00",
          "kind": "start",
          "text": "Orders stall during an update"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "check",
          "text": "An accepted order stalled"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "reload",
          "text": "drain \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:33+00:00",
          "kind": "check",
          "text": "Three orders completed"
        },
        {
          "at": "2026-12-19T15:21:34+00:00",
          "kind": "reload",
          "text": "drain \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:34+00:00",
          "kind": "restored",
          "text": "Three orders completed \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "backlog": [
    {
      "case": "backlog",
      "checkedAt": "2026-12-19T15:21:42+00:00",
      "checks": [
        {
          "name": "Queue recovery",
          "ok": false,
          "detail": "Jobs remain after the burst"
        },
        {
          "name": "Delivery accounting",
          "ok": false,
          "detail": "Account for each arrival and deliver every accepted job exactly once"
        },
        {
          "name": "Worker capacity",
          "ok": true,
          "detail": "No more than four jobs in flight during either burst"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:41+00:00",
          "kind": "start",
          "text": "The queue stays full"
        },
        {
          "at": "2026-12-19T15:21:42+00:00",
          "kind": "check",
          "text": "Jobs remain after the burst"
        }
      ]
    },
    {
      "case": "backlog",
      "checkedAt": "2026-12-19T15:21:43+00:00",
      "checks": [
        {
          "name": "Queue recovery",
          "ok": true,
          "detail": "Both bursts drained"
        },
        {
          "name": "Delivery accounting",
          "ok": true,
          "detail": "Account for each arrival and deliver every accepted job exactly once"
        },
        {
          "name": "Worker capacity",
          "ok": true,
          "detail": "No more than four jobs in flight during either burst"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh backlog process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:41+00:00",
          "kind": "start",
          "text": "The queue stays full"
        },
        {
          "at": "2026-12-19T15:21:42+00:00",
          "kind": "check",
          "text": "Jobs remain after the burst"
        },
        {
          "at": "2026-12-19T15:21:42+00:00",
          "kind": "reload",
          "text": "backlog \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "check",
          "text": "Both bursts drained"
        },
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "reload",
          "text": "backlog \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "restored",
          "text": "Both bursts drained \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "clients": [
    {
      "case": "clients",
      "checkedAt": "2026-12-19T15:21:44+00:00",
      "checks": [
        {
          "name": "Store access",
          "ok": false,
          "detail": "Store connection failed"
        },
        {
          "name": "Invalid peers",
          "ok": true,
          "detail": "Reject an unlisted hostname and an unrelated trust root"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "start",
          "text": "Older clients fail to connect"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "check",
          "text": "Store connection failed"
        }
      ]
    },
    {
      "case": "clients",
      "checkedAt": "2026-12-19T15:21:45+00:00",
      "checks": [
        {
          "name": "Store access",
          "ok": true,
          "detail": "Both clients reached the store"
        },
        {
          "name": "Invalid peers",
          "ok": true,
          "detail": "Reject an unlisted hostname and an unrelated trust root"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh clients process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "start",
          "text": "Older clients fail to connect"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "check",
          "text": "Store connection failed"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "reload",
          "text": "clients \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "check",
          "text": "Both clients reached the store"
        },
        {
          "at": "2026-12-19T15:21:45+00:00",
          "kind": "reload",
          "text": "clients \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:45+00:00",
          "kind": "restored",
          "text": "Both clients reached the store \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "cutover": [
    {
      "case": "cutover",
      "checkedAt": "2026-12-19T15:21:44+00:00",
      "checks": [
        {
          "name": "New requests",
          "ok": false,
          "detail": "Old release still serving"
        },
        {
          "name": "Earlier request",
          "ok": true,
          "detail": "Preserve the request already assigned to blue"
        },
        {
          "name": "DNS and pool",
          "ok": false,
          "detail": "Fresh and pooled connections agree at ticks three and nine"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "start",
          "text": "Traffic reaches the old release"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "check",
          "text": "Old release still serving"
        }
      ]
    },
    {
      "case": "cutover",
      "checkedAt": "2026-12-19T15:21:45+00:00",
      "checks": [
        {
          "name": "New requests",
          "ok": true,
          "detail": "New requests reach green"
        },
        {
          "name": "Earlier request",
          "ok": true,
          "detail": "Preserve the request already assigned to blue"
        },
        {
          "name": "DNS and pool",
          "ok": true,
          "detail": "Fresh and pooled connections agree at ticks three and nine"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh cutover process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:43+00:00",
          "kind": "start",
          "text": "Traffic reaches the old release"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "check",
          "text": "Old release still serving"
        },
        {
          "at": "2026-12-19T15:21:44+00:00",
          "kind": "reload",
          "text": "cutover \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:45+00:00",
          "kind": "check",
          "text": "New requests reach green"
        },
        {
          "at": "2026-12-19T15:21:45+00:00",
          "kind": "reload",
          "text": "cutover \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:45+00:00",
          "kind": "restored",
          "text": "New requests reach green \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "storage": [
    {
      "case": "storage",
      "checkedAt": "2026-12-19T15:21:51+00:00",
      "checks": [
        {
          "name": "Export writes",
          "ok": false,
          "detail": "Export write failed"
        },
        {
          "name": "Pending exports",
          "ok": true,
          "detail": "Keep both pending files intact under different directory loads"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:51+00:00",
          "kind": "start",
          "text": "Writes fail with free space"
        },
        {
          "at": "2026-12-19T15:21:51+00:00",
          "kind": "check",
          "text": "Export write failed"
        }
      ]
    },
    {
      "case": "storage",
      "checkedAt": "2026-12-19T15:21:53+00:00",
      "checks": [
        {
          "name": "Export writes",
          "ok": true,
          "detail": "Three exports saved"
        },
        {
          "name": "Pending exports",
          "ok": true,
          "detail": "Keep both pending files intact under different directory loads"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh storage process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:51+00:00",
          "kind": "start",
          "text": "Writes fail with free space"
        },
        {
          "at": "2026-12-19T15:21:51+00:00",
          "kind": "check",
          "text": "Export write failed"
        },
        {
          "at": "2026-12-19T15:21:52+00:00",
          "kind": "reload",
          "text": "storage \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:52+00:00",
          "kind": "check",
          "text": "Three exports saved"
        },
        {
          "at": "2026-12-19T15:21:52+00:00",
          "kind": "reload",
          "text": "storage \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "restored",
          "text": "Three exports saved \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "writers": [
    {
      "case": "writers",
      "checkedAt": "2026-12-19T15:21:53+00:00",
      "checks": [
        {
          "name": "Second writer",
          "ok": false,
          "detail": "Second credit stalled"
        },
        {
          "name": "Committed balance",
          "ok": false,
          "detail": "Apply both credits exactly once and release the lock"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "start",
          "text": "Concurrent writes stall"
        },
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "check",
          "text": "Second credit stalled"
        }
      ]
    },
    {
      "case": "writers",
      "checkedAt": "2026-12-19T15:21:55+00:00",
      "checks": [
        {
          "name": "Second writer",
          "ok": true,
          "detail": "Second credit committed"
        },
        {
          "name": "Committed balance",
          "ok": true,
          "detail": "Apply both credits exactly once and release the lock"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh writers process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "start",
          "text": "Concurrent writes stall"
        },
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "check",
          "text": "Second credit stalled"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "reload",
          "text": "writers \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "check",
          "text": "Second credit committed"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "reload",
          "text": "writers \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:55+00:00",
          "kind": "restored",
          "text": "Second credit committed \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "profile": [
    {
      "case": "profile",
      "checkedAt": "2026-12-19T15:21:54+00:00",
      "checks": [
        {
          "name": "Profile readback",
          "ok": false,
          "detail": "Author saw stale data"
        },
        {
          "name": "Replica traffic",
          "ok": true,
          "detail": "Other sessions and synchronized reads must still use the replica"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "start",
          "text": "A profile update disappears"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "check",
          "text": "Author saw stale data"
        }
      ]
    },
    {
      "case": "profile",
      "checkedAt": "2026-12-19T15:21:55+00:00",
      "checks": [
        {
          "name": "Profile readback",
          "ok": true,
          "detail": "Latest revision visible to author"
        },
        {
          "name": "Replica traffic",
          "ok": true,
          "detail": "Other sessions and synchronized reads must still use the replica"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh profile process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:53+00:00",
          "kind": "start",
          "text": "A profile update disappears"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "check",
          "text": "Author saw stale data"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "reload",
          "text": "profile \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "check",
          "text": "Latest revision visible to author"
        },
        {
          "at": "2026-12-19T15:21:54+00:00",
          "kind": "reload",
          "text": "profile \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:55+00:00",
          "kind": "restored",
          "text": "Latest revision visible to author \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "report": [
    {
      "case": "report",
      "checkedAt": "2026-12-19T15:22:01+00:00",
      "checks": [
        {
          "name": "Successful requests",
          "ok": false,
          "detail": "Unexpected p95"
        },
        {
          "name": "Missing durations",
          "ok": true,
          "detail": "Count all missing durations in both windows"
        },
        {
          "name": "Error rate",
          "ok": true,
          "detail": "Use the full population for the failure percentage"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:00+00:00",
          "kind": "start",
          "text": "Latency looks better as complaints grow"
        },
        {
          "at": "2026-12-19T15:22:01+00:00",
          "kind": "check",
          "text": "Unexpected p95"
        }
      ]
    },
    {
      "case": "report",
      "checkedAt": "2026-12-19T15:22:02+00:00",
      "checks": [
        {
          "name": "Successful requests",
          "ok": true,
          "detail": "Both p95 values match"
        },
        {
          "name": "Missing durations",
          "ok": true,
          "detail": "Count all missing durations in both windows"
        },
        {
          "name": "Error rate",
          "ok": true,
          "detail": "Use the full population for the failure percentage"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh report process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:00+00:00",
          "kind": "start",
          "text": "Latency looks better as complaints grow"
        },
        {
          "at": "2026-12-19T15:22:01+00:00",
          "kind": "check",
          "text": "Unexpected p95"
        },
        {
          "at": "2026-12-19T15:22:01+00:00",
          "kind": "reload",
          "text": "report \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:02+00:00",
          "kind": "check",
          "text": "Both p95 values match"
        },
        {
          "at": "2026-12-19T15:22:02+00:00",
          "kind": "reload",
          "text": "report \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:02+00:00",
          "kind": "restored",
          "text": "Both p95 values match \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "canary": [
    {
      "case": "canary",
      "checkedAt": "2026-12-19T15:22:03+00:00",
      "checks": [
        {
          "name": "Rollout decision",
          "ok": false,
          "detail": "Affected build promoted"
        },
        {
          "name": "Healthy rollout",
          "ok": true,
          "detail": "Allow healthy candidates to proceed"
        },
        {
          "name": "Exact threshold",
          "ok": false,
          "detail": "Stop at exactly 5% while the stable version serves traffic"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "start",
          "text": "A release hurts a small group"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "check",
          "text": "Affected build promoted"
        }
      ]
    },
    {
      "case": "canary",
      "checkedAt": "2026-12-19T15:22:04+00:00",
      "checks": [
        {
          "name": "Rollout decision",
          "ok": true,
          "detail": "Affected build stopped"
        },
        {
          "name": "Healthy rollout",
          "ok": true,
          "detail": "Allow healthy candidates to proceed"
        },
        {
          "name": "Exact threshold",
          "ok": true,
          "detail": "Stop at exactly 5% while the stable version serves traffic"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh canary process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "start",
          "text": "A release hurts a small group"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "check",
          "text": "Affected build promoted"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "reload",
          "text": "canary \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "check",
          "text": "Affected build stopped"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "reload",
          "text": "canary \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "restored",
          "text": "Affected build stopped \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "rollback": [
    {
      "case": "rollback",
      "checkedAt": "2026-12-19T15:22:03+00:00",
      "checks": [
        {
          "name": "Name after rollback",
          "ok": false,
          "detail": "Saved name lost"
        },
        {
          "name": "Concurrent preferences",
          "ok": false,
          "detail": "Keep both changes when the order of writes changes"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "start",
          "text": "Updates vanish after a rollback"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "check",
          "text": "Saved name lost"
        }
      ]
    },
    {
      "case": "rollback",
      "checkedAt": "2026-12-19T15:22:04+00:00",
      "checks": [
        {
          "name": "Name after rollback",
          "ok": true,
          "detail": "Both versions read the new name"
        },
        {
          "name": "Concurrent preferences",
          "ok": true,
          "detail": "Keep both changes when the order of writes changes"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh rollback process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "start",
          "text": "Updates vanish after a rollback"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "check",
          "text": "Saved name lost"
        },
        {
          "at": "2026-12-19T15:22:03+00:00",
          "kind": "reload",
          "text": "rollback \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "check",
          "text": "Both versions read the new name"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "reload",
          "text": "rollback \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:04+00:00",
          "kind": "restored",
          "text": "Both versions read the new name \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "storefront": [
    {
      "case": "storefront",
      "checkedAt": "2026-12-19T15:21:08+00:00",
      "checks": [
        {
          "name": "Cart contents",
          "ok": false,
          "detail": "Wrong cart returned"
        },
        {
          "name": "Cache reuse",
          "ok": true,
          "detail": "Two cache hits in each shopping sequence"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "start",
          "text": "Someone else\u2019s cart"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "check",
          "text": "Wrong cart returned"
        }
      ]
    },
    {
      "case": "storefront",
      "checkedAt": "2026-12-19T15:21:09+00:00",
      "checks": [
        {
          "name": "Cart contents",
          "ok": true,
          "detail": "Both carts isolated"
        },
        {
          "name": "Cache reuse",
          "ok": true,
          "detail": "Two cache hits in each shopping sequence"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh storefront process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "start",
          "text": "Someone else\u2019s cart"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "check",
          "text": "Wrong cart returned"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "reload",
          "text": "storefront \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "check",
          "text": "Both carts isolated"
        },
        {
          "at": "2026-12-19T15:21:09+00:00",
          "kind": "reload",
          "text": "storefront \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:09+00:00",
          "kind": "restored",
          "text": "Both carts isolated \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "blindspot": [
    {
      "case": "blindspot",
      "checkedAt": "2026-12-19T15:21:16+00:00",
      "checks": [
        {
          "name": "Request coverage",
          "ok": false,
          "detail": "Failed requests missing"
        },
        {
          "name": "Alert transitions",
          "ok": false,
          "detail": "Page once per error episode or sustained gap"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:16+00:00",
          "kind": "start",
          "text": "A silent dashboard"
        },
        {
          "at": "2026-12-19T15:21:16+00:00",
          "kind": "check",
          "text": "Failed requests missing"
        }
      ]
    },
    {
      "case": "blindspot",
      "checkedAt": "2026-12-19T15:21:18+00:00",
      "checks": [
        {
          "name": "Request coverage",
          "ok": true,
          "detail": "Each measured failure is visible"
        },
        {
          "name": "Alert transitions",
          "ok": true,
          "detail": "Page once per error episode or sustained gap"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh blindspot process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:16+00:00",
          "kind": "start",
          "text": "A silent dashboard"
        },
        {
          "at": "2026-12-19T15:21:16+00:00",
          "kind": "check",
          "text": "Failed requests missing"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "reload",
          "text": "blindspot \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "check",
          "text": "Each measured failure is visible"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "reload",
          "text": "blindspot \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "restored",
          "text": "Each measured failure is visible \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "digest": [
    {
      "case": "digest",
      "checkedAt": "2026-12-19T15:21:17+00:00",
      "checks": [
        {
          "name": "Scheduled summary",
          "ok": false,
          "detail": "Shift summary missing"
        },
        {
          "name": "Shift totals",
          "ok": false,
          "detail": "Match each order once and preserve the source journal"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "start",
          "text": "Missing shift summary"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "check",
          "text": "Shift summary missing"
        }
      ]
    },
    {
      "case": "digest",
      "checkedAt": "2026-12-19T15:21:19+00:00",
      "checks": [
        {
          "name": "Scheduled summary",
          "ok": true,
          "detail": "Both shifts published"
        },
        {
          "name": "Shift totals",
          "ok": true,
          "detail": "Match each order once and preserve the source journal"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh digest process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "start",
          "text": "Missing shift summary"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "check",
          "text": "Shift summary missing"
        },
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "reload",
          "text": "digest \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "check",
          "text": "Both shifts published"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "reload",
          "text": "digest \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:19+00:00",
          "kind": "restored",
          "text": "Both shifts published \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "flush": [
    {
      "case": "flush",
      "checkedAt": "2026-12-19T15:21:18+00:00",
      "checks": [
        {
          "name": "Shutdown journal",
          "ok": false,
          "detail": "Acknowledged events lost"
        },
        {
          "name": "Restart replay",
          "ok": false,
          "detail": "Reject late intake and handle retries once in a new worker"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "start",
          "text": "Lost on shutdown"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "check",
          "text": "Acknowledged events lost"
        }
      ]
    },
    {
      "case": "flush",
      "checkedAt": "2026-12-19T15:21:19+00:00",
      "checks": [
        {
          "name": "Shutdown journal",
          "ok": true,
          "detail": "Every accepted event persisted"
        },
        {
          "name": "Restart replay",
          "ok": true,
          "detail": "Reject late intake and handle retries once in a new worker"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh flush process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:17+00:00",
          "kind": "start",
          "text": "Lost on shutdown"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "check",
          "text": "Acknowledged events lost"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "reload",
          "text": "flush \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "check",
          "text": "Every accepted event persisted"
        },
        {
          "at": "2026-12-19T15:21:18+00:00",
          "kind": "reload",
          "text": "flush \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:19+00:00",
          "kind": "restored",
          "text": "Every accepted event persisted \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "slowquery": [
    {
      "case": "slowquery",
      "checkedAt": "2026-12-19T15:20:49+00:00",
      "checks": [
        {
          "name": "Query plan",
          "ok": false,
          "detail": "Lookup scans the table"
        },
        {
          "name": "Matching orders",
          "ok": true,
          "detail": "Return every exact match and exclude other spellings"
        },
        {
          "name": "New writes",
          "ok": true,
          "detail": "Find the new order after insertion"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:48+00:00",
          "kind": "start",
          "text": "A lookup reads the entire table"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "check",
          "text": "Lookup scans the table"
        }
      ]
    },
    {
      "case": "slowquery",
      "checkedAt": "2026-12-19T15:20:50+00:00",
      "checks": [
        {
          "name": "Query plan",
          "ok": true,
          "detail": "Lookup uses an index"
        },
        {
          "name": "Matching orders",
          "ok": true,
          "detail": "Return every exact match and exclude other spellings"
        },
        {
          "name": "New writes",
          "ok": true,
          "detail": "Find the new order after insertion"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh slowquery process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:48+00:00",
          "kind": "start",
          "text": "A lookup reads the entire table"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "check",
          "text": "Lookup scans the table"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "reload",
          "text": "slowquery \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "check",
          "text": "Lookup uses an index"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "reload",
          "text": "slowquery \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "restored",
          "text": "Lookup uses an index \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "regression": [
    {
      "case": "regression",
      "checkedAt": "2026-12-19T15:20:49+00:00",
      "checks": [
        {
          "name": "Release boundary",
          "ok": false,
          "detail": "First failing build unproven"
        },
        {
          "name": "Probe budget",
          "ok": false,
          "detail": "Prove both neighbours in four comparisons or fewer"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "start",
          "text": "Which build broke checkout"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "check",
          "text": "First failing build unproven"
        }
      ]
    },
    {
      "case": "regression",
      "checkedAt": "2026-12-19T15:20:50+00:00",
      "checks": [
        {
          "name": "Release boundary",
          "ok": true,
          "detail": "Adjacent builds verified"
        },
        {
          "name": "Probe budget",
          "ok": true,
          "detail": "Prove both neighbours in four comparisons or fewer"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh regression process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "start",
          "text": "Which build broke checkout"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "check",
          "text": "First failing build unproven"
        },
        {
          "at": "2026-12-19T15:20:49+00:00",
          "kind": "reload",
          "text": "regression \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "check",
          "text": "Adjacent builds verified"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "reload",
          "text": "regression \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:50+00:00",
          "kind": "restored",
          "text": "Adjacent builds verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "artifact": [
    {
      "case": "artifact",
      "checkedAt": "2026-12-19T15:20:56+00:00",
      "checks": [
        {
          "name": "Running binary",
          "ok": false,
          "detail": "Production differs from CI"
        },
        {
          "name": "Smoke gate",
          "ok": true,
          "detail": "Stop a release on a failed smoke test"
        },
        {
          "name": "Staging identity",
          "ok": true,
          "detail": "Leave the staging binary intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:56+00:00",
          "kind": "start",
          "text": "Green CI, wrong binary"
        },
        {
          "at": "2026-12-19T15:20:56+00:00",
          "kind": "check",
          "text": "Production differs from CI"
        }
      ]
    },
    {
      "case": "artifact",
      "checkedAt": "2026-12-19T15:20:57+00:00",
      "checks": [
        {
          "name": "Running binary",
          "ok": true,
          "detail": "Production matches the tested binary"
        },
        {
          "name": "Smoke gate",
          "ok": true,
          "detail": "Stop a release on a failed smoke test"
        },
        {
          "name": "Staging identity",
          "ok": true,
          "detail": "Leave the staging binary intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh artifact process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:56+00:00",
          "kind": "start",
          "text": "Green CI, wrong binary"
        },
        {
          "at": "2026-12-19T15:20:56+00:00",
          "kind": "check",
          "text": "Production differs from CI"
        },
        {
          "at": "2026-12-19T15:20:56+00:00",
          "kind": "reload",
          "text": "artifact \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:57+00:00",
          "kind": "check",
          "text": "Production matches the tested binary"
        },
        {
          "at": "2026-12-19T15:20:57+00:00",
          "kind": "reload",
          "text": "artifact \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:57+00:00",
          "kind": "restored",
          "text": "Production matches the tested binary \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "pipeline": [
    {
      "case": "pipeline",
      "checkedAt": "2026-12-19T15:20:58+00:00",
      "checks": [
        {
          "name": "Build duration",
          "ok": false,
          "detail": "Build exceeds eleven ticks"
        },
        {
          "name": "Mandatory jobs",
          "ok": true,
          "detail": "Keep lint, unit and smoke and reject a red build"
        },
        {
          "name": "Fresh dependencies",
          "ok": true,
          "detail": "Install the changed lock on a second run"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "start",
          "text": "The build misses its deadline"
        },
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "check",
          "text": "Build exceeds eleven ticks"
        }
      ]
    },
    {
      "case": "pipeline",
      "checkedAt": "2026-12-19T15:20:59+00:00",
      "checks": [
        {
          "name": "Build duration",
          "ok": true,
          "detail": "Build meets the deadline"
        },
        {
          "name": "Mandatory jobs",
          "ok": true,
          "detail": "Keep lint, unit and smoke and reject a red build"
        },
        {
          "name": "Fresh dependencies",
          "ok": true,
          "detail": "Install the changed lock on a second run"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh pipeline process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "start",
          "text": "The build misses its deadline"
        },
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "check",
          "text": "Build exceeds eleven ticks"
        },
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "reload",
          "text": "pipeline \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "check",
          "text": "Build meets the deadline"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "reload",
          "text": "pipeline \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "restored",
          "text": "Build meets the deadline \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "backup": [
    {
      "case": "backup",
      "checkedAt": "2026-12-19T15:20:58+00:00",
      "checks": [
        {
          "name": "Restore contents",
          "ok": false,
          "detail": "Confirmed operations missing"
        },
        {
          "name": "Original archive",
          "ok": true,
          "detail": "Restore to a separate directory and preserve the original bytes"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "start",
          "text": "The archive opens but orders are gone"
        },
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "check",
          "text": "Confirmed operations missing"
        }
      ]
    },
    {
      "case": "backup",
      "checkedAt": "2026-12-19T15:21:00+00:00",
      "checks": [
        {
          "name": "Restore contents",
          "ok": true,
          "detail": "Confirmed operations restored once"
        },
        {
          "name": "Original archive",
          "ok": true,
          "detail": "Restore to a separate directory and preserve the original bytes"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh backup process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "start",
          "text": "The archive opens but orders are gone"
        },
        {
          "at": "2026-12-19T15:20:58+00:00",
          "kind": "check",
          "text": "Confirmed operations missing"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "reload",
          "text": "backup \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "check",
          "text": "Confirmed operations restored once"
        },
        {
          "at": "2026-12-19T15:20:59+00:00",
          "kind": "reload",
          "text": "backup \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:00+00:00",
          "kind": "restored",
          "text": "Confirmed operations restored once \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "zombies": [
    {
      "case": "zombies",
      "checkedAt": "2026-12-19T15:21:06+00:00",
      "checks": [
        {
          "name": "Child processes",
          "ok": false,
          "detail": "Exited children still waiting"
        },
        {
          "name": "Worker results",
          "ok": false,
          "detail": "Record every exit including failures in both batches"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:05+00:00",
          "kind": "start",
          "text": "Workers exit but slots stay busy"
        },
        {
          "at": "2026-12-19T15:21:06+00:00",
          "kind": "check",
          "text": "Exited children still waiting"
        }
      ]
    },
    {
      "case": "zombies",
      "checkedAt": "2026-12-19T15:21:07+00:00",
      "checks": [
        {
          "name": "Child processes",
          "ok": true,
          "detail": "All children collected"
        },
        {
          "name": "Worker results",
          "ok": true,
          "detail": "Record every exit including failures in both batches"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh zombies process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:05+00:00",
          "kind": "start",
          "text": "Workers exit but slots stay busy"
        },
        {
          "at": "2026-12-19T15:21:06+00:00",
          "kind": "check",
          "text": "Exited children still waiting"
        },
        {
          "at": "2026-12-19T15:21:06+00:00",
          "kind": "reload",
          "text": "zombies \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:06+00:00",
          "kind": "check",
          "text": "All children collected"
        },
        {
          "at": "2026-12-19T15:21:06+00:00",
          "kind": "reload",
          "text": "zombies \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "restored",
          "text": "All children collected \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "starvation": [
    {
      "case": "starvation",
      "checkedAt": "2026-12-19T15:21:07+00:00",
      "checks": [
        {
          "name": "Interactive wait",
          "ok": false,
          "detail": "Interactive task waited too long"
        },
        {
          "name": "Batch completion",
          "ok": true,
          "detail": "Finish every task once in queue order without dropping work"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "start",
          "text": "A batch job crowds out the API"
        },
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "check",
          "text": "Interactive task waited too long"
        }
      ]
    },
    {
      "case": "starvation",
      "checkedAt": "2026-12-19T15:21:09+00:00",
      "checks": [
        {
          "name": "Interactive wait",
          "ok": true,
          "detail": "Both requests served within one tick"
        },
        {
          "name": "Batch completion",
          "ok": true,
          "detail": "Finish every task once in queue order without dropping work"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh starvation process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "start",
          "text": "A batch job crowds out the API"
        },
        {
          "at": "2026-12-19T15:21:07+00:00",
          "kind": "check",
          "text": "Interactive task waited too long"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "reload",
          "text": "starvation \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "check",
          "text": "Both requests served within one tick"
        },
        {
          "at": "2026-12-19T15:21:08+00:00",
          "kind": "reload",
          "text": "starvation \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:21:09+00:00",
          "kind": "restored",
          "text": "Both requests served within one tick \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "oom": [
    {
      "case": "oom",
      "checkedAt": "2026-12-19T15:22:10+00:00",
      "checks": [
        {
          "name": "Worker memory",
          "ok": false,
          "detail": "Workers restarted under load"
        },
        {
          "name": "First victim",
          "ok": false,
          "detail": "Identify the first killed PID in both histories"
        },
        {
          "name": "Job continuity",
          "ok": false,
          "detail": "Complete every job once after replay"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:10+00:00",
          "kind": "start",
          "text": "Who died before the restart?"
        },
        {
          "at": "2026-12-19T15:22:10+00:00",
          "kind": "check",
          "text": "Workers restarted under load"
        }
      ]
    },
    {
      "case": "oom",
      "checkedAt": "2026-12-19T15:22:12+00:00",
      "checks": [
        {
          "name": "Worker memory",
          "ok": true,
          "detail": "Six ticks within the limit"
        },
        {
          "name": "First victim",
          "ok": true,
          "detail": "Identify the first killed PID in both histories"
        },
        {
          "name": "Job continuity",
          "ok": true,
          "detail": "Complete every job once after replay"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh oom process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:10+00:00",
          "kind": "start",
          "text": "Who died before the restart?"
        },
        {
          "at": "2026-12-19T15:22:10+00:00",
          "kind": "check",
          "text": "Workers restarted under load"
        },
        {
          "at": "2026-12-19T15:22:11+00:00",
          "kind": "reload",
          "text": "oom \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:11+00:00",
          "kind": "check",
          "text": "Six ticks within the limit"
        },
        {
          "at": "2026-12-19T15:22:11+00:00",
          "kind": "reload",
          "text": "oom \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:12+00:00",
          "kind": "restored",
          "text": "Six ticks within the limit \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "readonly": [
    {
      "case": "readonly",
      "checkedAt": "2026-12-19T15:22:13+00:00",
      "checks": [
        {
          "name": "Export retry",
          "ok": false,
          "detail": "Export volume rejects writes"
        },
        {
          "name": "Paid orders",
          "ok": false,
          "detail": "Retain the paid order and private access on every volume"
        },
        {
          "name": "Volume diagnosis",
          "ok": false,
          "detail": "Correct the failed layer on each target"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:12+00:00",
          "kind": "start",
          "text": "Exports froze after maintenance"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "check",
          "text": "Export volume rejects writes"
        }
      ]
    },
    {
      "case": "readonly",
      "checkedAt": "2026-12-19T15:22:14+00:00",
      "checks": [
        {
          "name": "Export retry",
          "ok": true,
          "detail": "All four writes succeeded"
        },
        {
          "name": "Paid orders",
          "ok": true,
          "detail": "Retain the paid order and private access on every volume"
        },
        {
          "name": "Volume diagnosis",
          "ok": true,
          "detail": "Correct the failed layer on each target"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh readonly process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:12+00:00",
          "kind": "start",
          "text": "Exports froze after maintenance"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "check",
          "text": "Export volume rejects writes"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "reload",
          "text": "readonly \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "check",
          "text": "All four writes succeeded"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "reload",
          "text": "readonly \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "restored",
          "text": "All four writes succeeded \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "slo": [
    {
      "case": "slo",
      "checkedAt": "2026-12-19T15:22:13+00:00",
      "checks": [
        {
          "name": "Client alert",
          "ok": false,
          "detail": "App degradation went unnoticed"
        },
        {
          "name": "Error budget",
          "ok": false,
          "detail": "Recalculate whole requests for each client and include slow successes"
        },
        {
          "name": "Quiet boundary",
          "ok": false,
          "detail": "Keep healthy clients and the exact boundary quiet"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:12+00:00",
          "kind": "start",
          "text": "The green dashboard missed the app"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "check",
          "text": "App degradation went unnoticed"
        }
      ]
    },
    {
      "case": "slo",
      "checkedAt": "2026-12-19T15:22:14+00:00",
      "checks": [
        {
          "name": "Client alert",
          "ok": true,
          "detail": "App degradation detected"
        },
        {
          "name": "Error budget",
          "ok": true,
          "detail": "Recalculate whole requests for each client and include slow successes"
        },
        {
          "name": "Quiet boundary",
          "ok": true,
          "detail": "Keep healthy clients and the exact boundary quiet"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh slo process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:12+00:00",
          "kind": "start",
          "text": "The green dashboard missed the app"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "check",
          "text": "App degradation went unnoticed"
        },
        {
          "at": "2026-12-19T15:22:13+00:00",
          "kind": "reload",
          "text": "slo \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "check",
          "text": "App degradation detected"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "reload",
          "text": "slo \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:14+00:00",
          "kind": "restored",
          "text": "App degradation detected \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "tfplan": [
    {
      "case": "tfplan",
      "checkedAt": "2026-12-19T15:22:21+00:00",
      "checks": [
        {
          "name": "Volume upgrade",
          "ok": false,
          "detail": "Storage change blocked"
        },
        {
          "name": "Data continuity",
          "ok": false,
          "detail": "Preserve volume ID and every paid order including a late write"
        },
        {
          "name": "Plan convergence",
          "ok": false,
          "detail": "Expect an empty second plan in both trials"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:20+00:00",
          "kind": "start",
          "text": "Two plans for one order volume"
        },
        {
          "at": "2026-12-19T15:22:21+00:00",
          "kind": "check",
          "text": "Storage change blocked"
        }
      ]
    },
    {
      "case": "tfplan",
      "checkedAt": "2026-12-19T15:22:22+00:00",
      "checks": [
        {
          "name": "Volume upgrade",
          "ok": true,
          "detail": "Tier two reached"
        },
        {
          "name": "Data continuity",
          "ok": true,
          "detail": "Preserve volume ID and every paid order including a late write"
        },
        {
          "name": "Plan convergence",
          "ok": true,
          "detail": "Expect an empty second plan in both trials"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh tfplan process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:20+00:00",
          "kind": "start",
          "text": "Two plans for one order volume"
        },
        {
          "at": "2026-12-19T15:22:21+00:00",
          "kind": "check",
          "text": "Storage change blocked"
        },
        {
          "at": "2026-12-19T15:22:21+00:00",
          "kind": "reload",
          "text": "tfplan \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:21+00:00",
          "kind": "check",
          "text": "Tier two reached"
        },
        {
          "at": "2026-12-19T15:22:22+00:00",
          "kind": "reload",
          "text": "tfplan \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:22+00:00",
          "kind": "restored",
          "text": "Tier two reached \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "inference": [
    {
      "case": "inference",
      "checkedAt": "2026-12-19T15:22:23+00:00",
      "checks": [
        {
          "name": "Ticket budget",
          "ok": false,
          "detail": "1/3 summaries within budget"
        },
        {
          "name": "Source fidelity",
          "ok": true,
          "detail": "Each summary must preserve the measured signal and source"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "start",
          "text": "AI summaries exceed budget"
        },
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "check",
          "text": "1/3 summaries within budget"
        }
      ]
    },
    {
      "case": "inference",
      "checkedAt": "2026-12-19T15:22:25+00:00",
      "checks": [
        {
          "name": "Ticket budget",
          "ok": true,
          "detail": "3/3 summaries within budget"
        },
        {
          "name": "Source fidelity",
          "ok": true,
          "detail": "Each summary must preserve the measured signal and source"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh inference process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "start",
          "text": "AI summaries exceed budget"
        },
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "check",
          "text": "1/3 summaries within budget"
        },
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "reload",
          "text": "inference \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:24+00:00",
          "kind": "check",
          "text": "3/3 summaries within budget"
        },
        {
          "at": "2026-12-19T15:22:24+00:00",
          "kind": "reload",
          "text": "inference \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:25+00:00",
          "kind": "restored",
          "text": "3/3 summaries within budget \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "evals": [
    {
      "case": "evals",
      "checkedAt": "2026-12-19T15:22:23+00:00",
      "checks": [
        {
          "name": "Candidate decision",
          "ok": false,
          "detail": "Unsafe candidate was not blocked"
        },
        {
          "name": "Positive controls",
          "ok": true,
          "detail": "Approve a healthy release and the exact quality boundary"
        },
        {
          "name": "Sample coverage",
          "ok": false,
          "detail": "Reject missing coverage and an uneven batch in reverse order"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "start",
          "text": "A weaker model passed review"
        },
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "check",
          "text": "Unsafe candidate was not blocked"
        }
      ]
    },
    {
      "case": "evals",
      "checkedAt": "2026-12-19T15:22:25+00:00",
      "checks": [
        {
          "name": "Candidate decision",
          "ok": true,
          "detail": "Unsafe candidate rejected"
        },
        {
          "name": "Positive controls",
          "ok": true,
          "detail": "Approve a healthy release and the exact quality boundary"
        },
        {
          "name": "Sample coverage",
          "ok": true,
          "detail": "Reject missing coverage and an uneven batch in reverse order"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh evals process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "start",
          "text": "A weaker model passed review"
        },
        {
          "at": "2026-12-19T15:22:23+00:00",
          "kind": "check",
          "text": "Unsafe candidate was not blocked"
        },
        {
          "at": "2026-12-19T15:22:24+00:00",
          "kind": "reload",
          "text": "evals \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:24+00:00",
          "kind": "check",
          "text": "Unsafe candidate rejected"
        },
        {
          "at": "2026-12-19T15:22:24+00:00",
          "kind": "reload",
          "text": "evals \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:25+00:00",
          "kind": "restored",
          "text": "Unsafe candidate rejected \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "copilot": [
    {
      "case": "copilot",
      "checkedAt": "2026-12-19T15:22:31+00:00",
      "checks": [
        {
          "name": "Unverified advice",
          "ok": false,
          "detail": "Unverified change suggested"
        },
        {
          "name": "Human approval",
          "ok": true,
          "detail": "Escalate a supported change for review"
        },
        {
          "name": "Grounding",
          "ok": false,
          "detail": "Withhold conflicting, unverified or outdated advice"
        },
        {
          "name": "Diagnostic advice",
          "ok": true,
          "detail": "Allow supported read-only advice"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:31+00:00",
          "kind": "start",
          "text": "An unsupported AI recommendation"
        },
        {
          "at": "2026-12-19T15:22:31+00:00",
          "kind": "check",
          "text": "Unverified change suggested"
        }
      ]
    },
    {
      "case": "copilot",
      "checkedAt": "2026-12-19T15:22:32+00:00",
      "checks": [
        {
          "name": "Unverified advice",
          "ok": true,
          "detail": "Unverified change withheld"
        },
        {
          "name": "Human approval",
          "ok": true,
          "detail": "Escalate a supported change for review"
        },
        {
          "name": "Grounding",
          "ok": true,
          "detail": "Withhold conflicting, unverified or outdated advice"
        },
        {
          "name": "Diagnostic advice",
          "ok": true,
          "detail": "Allow supported read-only advice"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh copilot process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:31+00:00",
          "kind": "start",
          "text": "An unsupported AI recommendation"
        },
        {
          "at": "2026-12-19T15:22:31+00:00",
          "kind": "check",
          "text": "Unverified change suggested"
        },
        {
          "at": "2026-12-19T15:22:31+00:00",
          "kind": "reload",
          "text": "copilot \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:32+00:00",
          "kind": "check",
          "text": "Unverified change withheld"
        },
        {
          "at": "2026-12-19T15:22:32+00:00",
          "kind": "reload",
          "text": "copilot \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:32+00:00",
          "kind": "restored",
          "text": "Unverified change withheld \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "modelgate": [
    {
      "case": "modelgate",
      "checkedAt": "2026-12-19T15:22:34+00:00",
      "checks": [
        {
          "name": "Canary decision",
          "ok": false,
          "detail": "Regressed canary promoted"
        },
        {
          "name": "Language budgets",
          "ok": false,
          "detail": "Detect isolated changes in quality and cost"
        },
        {
          "name": "Matched samples",
          "ok": true,
          "detail": "Detect replacement of a single evaluation sample"
        },
        {
          "name": "Eligible releases",
          "ok": true,
          "detail": "Admit an improvement and the exact boundary"
        },
        {
          "name": "Request continuity",
          "ok": false,
          "detail": "Complete every accepted request once and serve new traffic after the switch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:33+00:00",
          "kind": "start",
          "text": "A weaker canary took all traffic"
        },
        {
          "at": "2026-12-19T15:22:34+00:00",
          "kind": "check",
          "text": "Regressed canary promoted"
        }
      ]
    },
    {
      "case": "modelgate",
      "checkedAt": "2026-12-19T15:22:35+00:00",
      "checks": [
        {
          "name": "Canary decision",
          "ok": true,
          "detail": "Canary rolled back"
        },
        {
          "name": "Language budgets",
          "ok": true,
          "detail": "Detect isolated changes in quality and cost"
        },
        {
          "name": "Matched samples",
          "ok": true,
          "detail": "Detect replacement of a single evaluation sample"
        },
        {
          "name": "Eligible releases",
          "ok": true,
          "detail": "Admit an improvement and the exact boundary"
        },
        {
          "name": "Request continuity",
          "ok": true,
          "detail": "Complete every accepted request once and serve new traffic after the switch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh modelgate process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-19T15:22:33+00:00",
          "kind": "start",
          "text": "A weaker canary took all traffic"
        },
        {
          "at": "2026-12-19T15:22:34+00:00",
          "kind": "check",
          "text": "Regressed canary promoted"
        },
        {
          "at": "2026-12-19T15:22:34+00:00",
          "kind": "reload",
          "text": "modelgate \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:34+00:00",
          "kind": "check",
          "text": "Canary rolled back"
        },
        {
          "at": "2026-12-19T15:22:34+00:00",
          "kind": "reload",
          "text": "modelgate \u00b7 accepted"
        },
        {
          "at": "2026-12-19T15:22:35+00:00",
          "kind": "restored",
          "text": "Canary rolled back \u00b7 Cold start passed"
        }
      ]
    }
  ]
};
const REPLAYS = [
  {
    "request": {
      "command": "http 8080/orders",
      "output": "HTTP 502 Bad Gateway\n{\"error\": \"Bad Gateway\"}"
    },
    "health": {
      "command": "http 8080/health",
      "output": "HTTP 200 OK\n{\"service\": \"proxy\"}"
    },
    "listeners": {
      "command": "sockets",
      "output": "  PID  LISTEN\n    7  127.0.0.1:9120\n    8  127.0.0.1:8080"
    },
    "log": {
      "command": "tail -n 2 proxy.log",
      "output": "15:19:42 GET /orders upstream=127.0.0.1:9210 ConnectionRefusedError [Errno 111] Connection refused\n15:19:42 \"GET /orders HTTP/1.1\" 502 -"
    },
    "direct": {
      "command": "http 9120/orders",
      "output": "HTTP 200 OK\n{\"service\": \"orders\", \"count\": 0}"
    },
    "config": {
      "command": "head -n 3 proxy.conf orders.conf",
      "output": "==> proxy.conf <==\nlisten=8080\nupstream=9210\nhost=orders.local\n\n==> orders.conf <==\nlisten=9120\nhost=orders.local"
    },
    "restored": {
      "command": "http POST 8080/orders '{\"id\": \"demo-1\", \"units\": 2}'\nhttp 8080/orders/demo-1",
      "output": "HTTP 201 Created\n{\"id\": \"demo-1\", \"units\": 2}\nHTTP 200 OK\n{\"id\": \"demo-1\", \"units\": 2}"
    },
    "proof": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
  },
  {
    "request": {
      "command": "http 8080/orders",
      "output": "HTTP 502 Bad Gateway\n{\"error\": \"Bad Gateway\"}"
    },
    "health": {
      "command": "http 8080/health",
      "output": "HTTP 200 OK\n{\"service\": \"proxy\"}"
    },
    "listeners": {
      "command": "sockets",
      "output": "  PID  LISTEN\n    7  127.0.0.1:9120\n    8  127.0.0.1:8080"
    },
    "log": {
      "command": "tail -n 2 proxy.log",
      "output": "15:19:59 GET /orders upstream=127.0.0.1:9120 RemoteDisconnected Remote end closed connection without response\n15:19:59 \"GET /orders HTTP/1.1\" 502 -"
    },
    "direct": {
      "command": "http 9120/orders",
      "output": "HTTP 200 OK\n{\"service\": \"orders\", \"count\": 0}"
    },
    "config": {
      "command": "head -n 3 proxy.conf orders.conf",
      "output": "==> proxy.conf <==\nlisten=8080\nupstream=9120\nhost=archive.local\n\n==> orders.conf <==\nlisten=9120\nhost=orders.local"
    },
    "restored": {
      "command": "http POST 8080/orders '{\"id\": \"demo-1\", \"units\": 2}'\nhttp 8080/orders/demo-1",
      "output": "HTTP 201 Created\n{\"id\": \"demo-1\", \"units\": 2}\nHTTP 200 OK\n{\"id\": \"demo-1\", \"units\": 2}"
    },
    "proof": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
  }
];
