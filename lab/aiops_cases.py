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

TRANSLATIONS = {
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
