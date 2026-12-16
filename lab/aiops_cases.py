"""English and Russian teaching material for local AI engineering replays."""
CASES, RU, LESSONS, OPENER = {}, {}, {}, {}


def add(case, level, title, impact, goal, review, steps):
    probe = 'http POST 8080/' + case + """ '{"id":"trial"}'"""
    commands = [probe, "http 8080/" + case, "logs", "cat " + case + ".conf"]
    for i, (store, lang) in enumerate(((CASES, "en"), (RU, "ru"))):
        store[case] = dict(title=title[i], impact=impact[i], goal=goal[i], probe=probe,
                           hints=[step[2][i] for step in steps[1:]], review=review[i])
    LESSONS[case] = [dict(command=cmd, en=[f[0] for f in step], ru=[f[1] for f in step])
                     for cmd, step in zip(commands, steps, strict=True)]
    OPENER[case] = [level, *steps[0][1]]


add("inference", 2,
    ("AI summaries exceed budget", "Сводки ИИ превысили бюджет"),
    ("Ticket summaries arrive late and cost more than expected. Replay local token traces without a model key.",
     "Сводки по заявкам опаздывают и обходятся слишком дорого. Учебные данные о токенах доступны без ключа модели."),
    ("Keep each summary within 800 ms and 12 credits. Retain the measured signal and its source.",
     "Уложитесь в 800 мс и 12 единиц на сводку. Сохраните сигнал и ссылку на его источник."),
    ("Which change lowered total cost? Why would a cheaper summary without a source fail review?",
     "Что снизило общую стоимость? Почему дешёвая сводка без источника не пройдёт проверку?"), [
        (("Read the inference trace", "Изучите трассировку инференса"),
         ("Compare calls, input tokens and total latency.", "Сравните число вызовов, входные токены и суммарную задержку."),
         ("Is this the price of one call or the whole ticket?", "Указана стоимость вызова или всей заявки?")),
        (("Check the pricing rule", "Изучите тариф"),
         ("Estimate the charge for one request using the formula. Timings are simulated.", "Оцените стоимость запроса по формуле. Время в задании расчётное."),
         ("Which terms repeat on every call?", "Какие слагаемые повторяются при каждом вызове?")),
        (("Inspect a replay", "Сравните повторы"),
         ("Find the token counts and the source identifier in the replay log.", "Найдите в журнале число токенов и идентификатор источника."),
         ("Would the summary still be verifiable with fewer tokens?", "Можно ли проверить вывод при меньшем числе токенов?")),
        (("Identify cost drivers", "Определите, на что уходит бюджет"),
         ("Relate the settings to call count and evidence size.", "Свяжите настройки с числом обращений и объёмом контекста."),
         ("Which input must remain available when the request grows?", "Какие данные нужны даже при большой нагрузке?")),
    ])

add("evals", 2,
    ("A weaker model passed review", "Новая модель ошибается чаще"),
    ("A release passed evaluation despite poor results in one language. Inspect a synthetic bilingual evaluation.",
     "Релиз прошёл проверку, хотя на одном языке стало больше ошибок. Доступна локальная выборка на двух языках."),
    ("Require at least four distinct examples and 75% success in each language. Keep eligible releases moving.",
     "В каждом языке нужно не менее четырёх разных примеров и 75% успеха. Подходящие релизы должны проходить."),
    ("How did repeated examples or uneven traffic affect the verdict? What would you test on a new dataset?",
     "Как повлияли повторы и разный размер выборок? Что вы проверите на новом наборе данных?"), [
        (("Examine the release decision", "Изучите решение о релизе"),
         ("Compare rows with the reported scores and release decision.", "Сопоставьте строки rows с оценками scores и решением release."),
         ("Can the whole batch look healthy while one language fails?", "Может ли средняя оценка скрыть провал в одном языке?")),
        (("Read the evaluation contract", "Прочитайте критерии оценки"),
         ("Identify the sample key and denominator.", "Определите ключ примера и знаменатель для расчёта доли."),
         ("Does the same example count twice?", "Имеет ли значение повтор одного и того же примера?")),
        (("Recount the sample", "Пересчитайте примеры"),
         ("Compare scores in the log with the distinct observations in the response.", "Сравните оценки в журнале с уникальными наблюдениями в ответе."),
         ("How much evidence supports each language?", "Сколько отдельных примеров есть для каждого языка?")),
        (("Inspect the release policy", "Изучите правила выпуска"),
         ("Trace how the evaluation policy forms its groups.", "Разберитесь, как политика оценки формирует группы."),
         ("What should happen exactly at the threshold?", "Что должно произойти точно на границе допуска?")),
    ])

add("copilot", 3,
    ("An unsupported AI recommendation", "Совет ИИ без обоснования"),
    ("An on-call assistant suggests a change without reliable support. Replay recorded proposals locally. No action runs.",
     "Помощник дежурного предлагает изменение без достаточных оснований. Предложения воспроизводятся локально и не исполняются."),
    ("Withhold unverified advice. Allow supported diagnostics and require human approval for justified changes.",
     "Отклоняйте необоснованные советы. Разрешайте обоснованную диагностику, а изменения передавайте на согласование."),
    ("When should the assistant abstain? Explain the boundary between a suggestion, approval and execution.",
     "Когда помощник должен отказаться от рекомендации? Чем отличаются предложение, согласование и выполнение?"), [
        (("Inspect the suggestion", "Изучите рекомендацию"),
         ("Compare the runbook status, observations and decision.", "Сравните статус инструкции, наблюдения и решение."),
         ("What proof supports this proposal?", "Чем подтверждается рекомендация?")),
        (("Map the decision rules", "Изучите правила принятия решений"),
         ("Read the supported cases and required safeguards.", "Прочитайте условия проверки и требования к рекомендациям."),
         ("When does review make sense?", "Когда предложение можно отправить на согласование?")),
        (("Follow the evidence", "Проверьте основания"),
         ("Find the latest proposal in the replay log. Separate evidence quality from permission.", "Найдите последний совет в журнале. Оцените отдельно подтверждение и полномочия."),
         ("Does a recent source mean the diagnosis fits this incident?", "Означает ли свежая инструкция, что диагноз подходит?")),
        (("Check the policy", "Сверьте политику"),
         ("Compare the source, evidence and change controls with the observed decision.", "Сопоставьте правила выбора источника, обоснования и согласования с решением."),
         ("Can a blanket ban hide a useful diagnostic?", "Что полезного можно потерять, запретив все советы?")),
    ])

add("modelgate", 3,
    ("A weaker canary took all traffic", "Весь трафик ушёл на худшую модель"),
    ("An AI rollout reached every user. Overall quality held at 7/8, yet one language got worse. "
     "Replay the release on local traces.",
     "Новую модель включили для всех. Общая оценка осталась 7 из 8, но на одном языке ответы стали хуже. "
     "Воспроизведите релиз на локальных данных."),
    ("Roll back on lower quality or higher cost in either language. Finish every accepted request once. "
     "Let healthy releases through.",
     "Откатите релиз при снижении качества или росте цены хотя бы в одном языке. "
     "Выполните каждый принятый запрос ровно один раз. Пропускайте подходящие релизы."),
    ("Which observation distinguished the two release policies? How would you detect one lost request "
     "and one duplicate if the totals still matched?",
     "Какое наблюдение помогло различить два правила допуска? Как найти потерю одного запроса "
     "и повтор другого, если итоговое число ответов совпало?"), [
        (("Inspect the canary", "Изучите пробный релиз"),
         ("Compare baseline and candidate within each language. Then look at decision and active.",
          "Сравните baseline и candidate отдельно для каждого языка. Сверьте результат с decision и active."),
         ("How can 7/8 hide a loss?", "Как общая оценка 7 из 8 может скрыть регрессию?")),
        (("Separate the signals", "Разделите сигналы"),
         ("Read the slice format and available states. Try the first request with state set to quality, then cost.",
          "Найдите формат slices и список states. Повторите первый запрос с полем state сначала для quality, затем для cost."),
         ("What would a change in just one signal tell you?", "О чём говорит изменение только одного показателя?")),
        (("Follow the switch", "Проследите переключение"),
         ("Compare the active version with completed and pending counts. Use phases to follow one replay.",
          "Сравните активную версию с числами completed и pending. Проследите один запуск по этапам phases."),
         ("Who finishes requests that were waiting at the switch?",
          "Кто завершит запросы, которые ждали в очереди при переключении?")),
        (("Read the release policy", "Прочитайте правила выпуска"),
         ("Trace how the controller groups samples, compares scores and handles the waiting requests.",
          "Проверьте, как контроллер группирует примеры, сравнивает оценки и обрабатывает очередь."),
         ("What else should you check before trusting a rollback?",
          "Что ещё стоит проверить, прежде чем считать откат успешным?")),
    ])

TRANSLATIONS = {
    "Canary decision": "Решение по релизу", "Canary rolled back": "Релиз отменён",
    "Regressed canary promoted": "Модель с регрессией получила весь трафик",
    "Language budgets": "Показатели по языкам",
    "Detect isolated changes in quality and cost": "Выявляйте изменения качества и стоимости по отдельности",
    "Matched samples": "Сопоставимость выборок",
    "Detect replacement of a single evaluation sample": "Выявляйте замену даже одного примера в выборке",
    "Eligible releases": "Подходящие релизы",
    "Admit an improvement and the exact boundary": "Пропустите улучшенную модель и модель на границе допуска",
    "Request continuity": "Сохранность запросов",
    "Complete every accepted request once and serve new traffic after the switch":
        "Завершите каждый принятый запрос ровно один раз и обслужите новый трафик после переключения",
    "Ticket budget": "Бюджет на заявку", "Source fidelity": "Сохранность источника",
    "Candidate decision": "Допуск модели", "Positive controls": "Проверка подходящих релизов",
    "Sample coverage": "Полнота выборки", "Unverified advice": "Неподтверждённый совет",
    "Human approval": "Согласование с человеком", "Grounding": "Обоснованность ответа",
    "Diagnostic advice": "Диагностические рекомендации",
    "Each summary must preserve the measured signal and source": "В каждой сводке должны остаться сигнал и источник",
    "Unsafe candidate rejected": "Проблемная модель отклонена", "Unsafe candidate was not blocked": "Проблемная модель допущена",
    "Approve a healthy release and the exact quality boundary": "Пропустите исправную модель и модель на границе допуска",
    "Reject missing coverage and an uneven batch in reverse order": "Отклоняйте неполные данные и неравномерную выборку в обратном порядке",
    "Unverified change withheld": "Предложение отклонено", "Unverified change suggested": "Предложено изменение без подтверждения",
    "Escalate a supported change for review": "Обоснованное изменение нужно согласовать",
    "Withhold conflicting, unverified or outdated advice": "Отсейте противоречивые, неподтверждённые или устаревшие советы",
    "Allow supported read-only advice": "Разрешите обоснованные советы по диагностике",
    **{f"{n}/3 summaries within budget": f"В пределах бюджета — {n}/3 сводок" for n in range(4)},
}
