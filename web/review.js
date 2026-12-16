// Public, deterministic review exercises. Patches are display text only. Each
// replay allocates fresh state and compares effects visible after every event.
"use strict";
(() => {
  const event = (id, en, ru) => ({id, label: [en, ru]});
  const patch = (code, en, ru) => ({code, question: [en, ru]});
  const models = [
    {
      id: "delivery",
      title: ["Order receipts", "Квитанции заказов"],
      brief: ["Orders A and B contain the same item. Each order must ship once. A retry must return the original receipt, even after a worker restarts.",
        "В заказах A и B один и тот же товар. На каждый заказ нужна одна отгрузка. При повторе должна вернуться первая квитанция, даже после перезапуска."],
      actions: [event("A","Send A","Заказ A"), event("B","Send B","Заказ B"), event("restart","Restart","Перезапуск")],
      patches: {
        A: patch("return memory.once(order.id, ship)",
          "Can a customer safely retry after losing a response?", "Что увидит покупатель при повторе после потери ответа?"),
        B: patch("return store.once(order.sku, ship)",
          "Which order owns the receipt?", "Какому заказу принадлежит квитанция?")
      },
      columns: [["Shipments","Отгрузки"], ["Receipts","Квитанции"]]
    },
    {
      id: "modelgate",
      title: ["Model rollout", "Релиз модели"],
      brief: ["Both versions start at EN 4/4 and RU 3/4, each costing 8,300 micros per request. Change the candidate, then evaluate it. Require the same samples and no loss in quality or increase in cost in either language.",
        "В начале у обеих версий EN 4/4 и RU 3/4, цена запроса в каждой группе — 8300 миллионных долей. Измените кандидата и оцените его. Для каждого языка нужны те же примеры без потери качества или роста цены."],
      actions: [event("quality","EN 3/4 · RU 4/4","EN 3/4 · RU 4/4"),
        event("cost","Cost 8800 · 7800","Цена 8800 · 7800"),
        event("replace","Replace one sample","Заменить пример"), event("decide","Evaluate","Оценить релиз")],
      patches: {
        A: patch("allow = same_ids && stable(all_samples)",
          "Can a flat overall score hide a problem for one group?", "Достаточно ли общего результата для оценки каждой группы?"),
        B: patch("allow = same_size && stable_each_locale()",
          "Which observations can we compare between releases?", "Какие наблюдения сопоставимы у двух версий?")
      },
      columns: [["Correct · cost · IDs paired","Верно · цена · пары по ID"], ["Release","Выпуск"]]
    },
    {
      id: "probes",
      title: ["Health probes", "Проверки состояния"],
      brief: ["The API starts healthy. Each probe decides whether to route traffic and restart the process. A stalled worker needs a restart. A database outage should only pause traffic.",
        "Изначально API исправен. При проверке решите, направлять ли трафик и нужен ли перезапуск. Зависший процесс нужно перезапустить. При сбое базы достаточно приостановить трафик."],
      actions: [event("db","DB down","База недоступна"), event("hang","Worker stuck","Процесс завис"),
        event("recover","Recover both","Восстановить оба"), event("probe","Probe","Проверить")],
      patches: {
        A: patch("restart = !ready\nroute = ready",
          "What would a restart actually restore?", "Что сможет восстановить перезапуск?"),
        B: patch("restart = !alive\nroute = alive",
          "When will the customer get a usable response?", "Когда клиент получит полезный ответ?")
      },
      columns: [["Route traffic","Трафик"], ["Restart","Перезапуск"]]
    },
    {
      id: "queue", lab: "papers",
      title: ["Invoice queue", "Очередь счетов"],
      brief: ["Each submission adds a new invoice. A worker takes one, sends it, then acknowledges it. After a crash another worker can retry unfinished work. Every invoice must reach the customer exactly once.",
        "Каждая заявка добавляет новый счёт. Обработчик забирает его, отправляет и подтверждает работу. После сбоя незавершённое задание можно забрать снова. Клиент должен получить каждый счёт ровно один раз."],
      actions: [event("submit","Submit","Заявка"), event("claim","Take","Забрать"),
        event("send","Send","Отправить"), event("ack","Acknowledge","Подтвердить"), event("crash","Worker crash","Сбой процесса")],
      patches: {
        A: patch("job = queue.take_and_ack()\nmail.once(job.id)",
          "Which invoices can another worker still recover?", "Какие счета ещё сможет получить другой обработчик?"),
        B: patch("job = queue.take()\nmail.send(job)\nqueue.ack(job)",
          "Does one completed task imply one customer email?", "Значит ли одно выполненное задание, что клиент получил одно письмо?")
      },
      columns: [["Outstanding IDs","В работе и в очереди"], ["Delivered IDs","Получены клиентом"]]
    },
    {
      id: "profile",
      title: ["Replica reads", "Чтение с реплики"],
      brief: ["Both copies start at v0. Each save increments the primary version. The author must see their latest save immediately. Other readers and authors with a caught-up replica must use the replica.",
        "Обе копии начинают с v0. Запись повышает версию на основном узле. Автор должен сразу видеть свою правку. Остальные читатели обращаются к реплике, как и автор после синхронизации."],
      actions: [event("save","Save","Записать"), event("author","Author reads","Читает автор"),
        event("guest","Guest reads","Читает гость"), event("sync","Sync replica","Синхронизация")],
      patches: {
        A: patch("source = replica",
          "When can a successful response show an older value?", "Когда успешный ответ может содержать старое значение?"),
        B: patch("source = lag > 0 ? primary : replica",
          "Which reads must reach the primary during lag?", "Какие чтения требуют обращения к основному узлу при отставании?")
      },
      columns: [["Primary · replica","Основной узел · реплика"], ["Read result","Ответ на чтение"]]
    },
    {
      id: "alerts",
      title: ["Paging policy", "Вызов дежурного"],
      brief: ["Each action adds one minute. Page on the third consecutive minute with at least 5% failures, then clear on the first healthy minute.",
        "Каждое действие добавляет минуту. Вызовите дежурного на третьей минуте подряд с долей ошибок от 5%. Снимите тревогу в первую минуту ниже порога."],
      actions: [event("low","1% errors","1% ошибок"), event("edge","5% errors","5% ошибок"), event("high","9% errors","9% ошибок")],
      patches: {
        A: patch("if errors >= 5%: count += 1\npage = count >= 3 && errors >= 5%",
          "Does the evidence describe one continuous outage?", "Зафиксирован ли один непрерывный сбой?"),
        B: patch("count = errors > 5% ? count + 1 : 0\npage = count >= 3",
          "At what point should the engineer be paged?", "В какой момент нужно вызвать инженера?")
      },
      columns: [["Minute · errors","Минута · ошибки"], ["Page","Вызов"]]
    },
    {
      id: "deploy",
      title: ["Deployment race", "Гонка выкладок"],
      brief: ["Version 1 serves traffic. Request a release or rollback, then finish the jobs in any order. Only the latest request may change the live version. Finishing an absent job has no effect.",
        "Работает v1. Запросите релиз или откат и завершайте задания в любом порядке. Менять рабочую версию может только последнее назначение. Завершение отсутствующего задания ничего не меняет."],
      actions: [event("release","Request v2","Запросить v2"), event("rollback","Roll back to v1","Откатить на v1"),
        event("finish2","Finish v2","Завершить v2"), event("finish1","Finish v1","Завершить v1")],
      patches: {
        A: patch("on_finish(job):\n  live = job.version",
          "Which intent does the last completed job represent?", "Какой запрос выполнило последнее завершённое задание?"),
        B: patch("on_finish(job):\n  live = max(live, job.version)",
          "Does a larger version number always mean a newer request?", "Всегда ли больший номер версии означает более свежий запрос?")
      },
      columns: [["Requested","Запрошена"], ["Serving","В работе"]]
    }
  ];

  const routes = {
    delivery: ["checkout", "delivery", "receipt", "returns", "retries", "billing", "uploads"],
    modelgate: ["modelgate", "copilot", "evals", "inference", "canary"],
    probes: ["probes", "stock", "rates", "events", "rollout", "clients"],
    queue: ["queue", "papers", "backlog", "drain", "storage", "space"],
    profile: ["profile", "prices", "ledger", "writers", "rollback"],
    alerts: ["alerts", "report", "latency", "coupon"],
    deploy: ["deploy", "cutover"]
  };
  function forCase(id) {
    return Object.keys(routes).find(key => routes[key].includes(String(id).split(":")[0])) || "delivery";
  }

  const list = values => values.join(", ") || "—";
  const replay = {
    delivery(steps, revision) {
      const receipts = new Map(), shipments = [], responses = [];
      return steps.map(event => {
        if (event === "restart") {
          if (revision === "A") receipts.clear();
        } else {
          const key = revision === "B" ? "sku-5" : event;
          if (!receipts.has(key)) {
            shipments.push(event);
            receipts.set(key, event);
          }
          responses.push(receipts.get(key));
        }
        return [list(shipments), list(responses)];
      });
    },
    modelgate(steps, revision) {
      const baseline = [[4, 8300], [3, 8300]];
      const scores = baseline.map(row => [...row]);
      let matched = 8;
      return steps.map(event => {
        if (event === "quality") [scores[0][0], scores[1][0]] = [3, 4];
        if (event === "cost") [scores[0][1], scores[1][1]] = [8800, 7800];
        if (event === "replace") matched = 7;
        const stable = ([correct, price], [before, cost]) => correct >= before && price <= cost;
        const sum = rows => rows[0].map((n, i) => n + rows[1][i]);
        const safe = revision === "A" ? stable(sum(scores), sum(baseline)) :
          scores.every((row,i) => stable(row, baseline[i]));
        // A replaced sample keeps the count at eight, but only seven IDs match.
        const allowed = safe && (revision === "B" || matched === 8);
        const facts = scores.map(([n,cost], i) => (i ? "RU " : "EN ") + n + "/4 · " + cost);
        return [facts.join(" / ") + " · " + matched + "/8", event === "decide" ? (allowed ? "v2" : "v1") : "—"];
      });
    },
    probes(steps, revision) {
      let db = true, live = true;
      return steps.map(event => {
        if (event === "db") db = false;
        if (event === "hang") live = false;
        if (event === "recover") db = live = true;
        if (event !== "probe") return ["—", "—"];
        const ready = db && live;
        return [String(revision === "B" ? live : ready), String(revision === "A" ? !ready : !live)];
      });
    },
    queue(steps, revision) {
      let counter = 0, job = null, sent = false;
      const waiting = [], delivered = [];
      return steps.map(event => {
        if (event === "submit") waiting.push(++counter);
        if (event === "claim" && !job && waiting.length) {
          job = waiting.shift();
          sent = false;
        }
        if (event === "send" && job && !sent) {
          if (revision === "B" || !delivered.includes(job)) delivered.push(job);
          sent = true;
        }
        if (event === "ack" && sent) job = null;
        if (event === "crash" && job) {
          if (revision !== "A") waiting.unshift(job);
          job = null;
        }
        return [list(job ? [job,...waiting] : waiting), list(delivered)];
      });
    },
    profile(steps, revision) {
      let primary = 0, replica = 0;
      return steps.map(event => {
        if (event === "save") primary++;
        if (event === "sync") replica = primary;
        const read = event === "author" || event === "guest";
        const direct = revision !== "A" && primary > replica && (event === "author" || revision === "B");
        const result = direct ? "primary v" + primary : "replica v" + replica;
        return ["v" + primary + " · v" + replica, read ? result : "—"];
      });
    },
    alerts(steps, revision) {
      let count = 0;
      return steps.map((event,i) => {
        const rate = {low:1, edge:5, high:9}[event];
        const high = revision === "B" ? rate > 5 : rate >= 5;
        if (high) count++;
        else if (revision !== "A") count = 0;
        return [(i + 1) + " · " + rate + "%", String(high && count >= 3)];
      });
    },
    deploy(steps, revision) {
      let desired = 1, live = 1;
      const pending = new Set();
      return steps.map(event => {
        if (event === "release" || event === "rollback") {
          desired = event === "release" ? 2 : 1;
          pending.add(desired);
        } else {
          const version = event === "finish2" ? 2 : 1;
          if (pending.delete(version)) {
            if (revision === "B") live = Math.max(live, version);
            else if (revision === "A" || version === desired) live = version;
          }
        }
        return ["v" + desired, "v" + live];
      });
    }
  };

  function impact(id, revision, steps, first, candidate) {
    if (first < 0) return ["These actions agree. A matching run alone cannot validate a change.",
      "Результаты совпали. Одной такой проверки недостаточно для приёмки."];
    const a = revision === "A";
    if (id === "delivery") return a ?
      ["One order shipped twice. Who will receive the extra parcel?", "Один заказ отправлен дважды. Кто получит лишнюю посылку?"] :
      ["Two buyers share a receipt. Which shipment is missing?", "У двух покупателей одна квитанция. Какой отгрузки не хватает?"];
    if (id === "modelgate") {
      if (!a) return ["The release used different examples. The group scores no longer measure the same questions.",
        "В релизе сравнили разные примеры. Оценки групп получены на разных вопросах."];
      const quality = steps.slice(0, first).includes("quality");
      return quality ?
        ["EN users received a model with fewer correct answers. Compare both language groups.",
          "Для EN выпустили модель с меньшим числом верных ответов. Сопоставьте языковые группы."] :
        ["EN requests now cost more. Which group offsets the increase?",
          "Запросы EN стали дороже. Какая группа компенсирует рост цены?"];
    }
    if (id === "probes") return a ?
      ["The controller would restart a responsive worker while the database stays down.",
        "Контроллер перезапустит работающий процесс. База при этом останется недоступной."] :
      ["The router would send requests to a worker that cannot reach the database.",
        "Запросы попадут на процесс, который не может обратиться к базе."];
    if (id === "queue") return a ?
      ["The broker cannot retry this task. Check whether its invoice ever arrived.",
        "Брокер больше не сможет повторить это задание. Успел ли клиент получить счёт?"] :
      ["The customer received a duplicate invoice. Compare the delivery IDs.",
        "Клиент получил повторный счёт. Сравните идентификаторы доставок."];
    if (id === "profile") return a ?
      ["The author sees an old value after a confirmed save.", "После подтверждённой записи автор видит старое значение."] :
      ["An unrelated read added load to the primary during replication lag.",
        "Пока реплика отстаёт, чтение гостя нагружает основной узел."];
    if (id === "alerts") return a ?
      ["The engineer was paged for separate spikes.", "Дежурного вызвали из-за нескольких разрозненных всплесков."] :
      ["A sustained incident did not page the engineer on time.", "При длительном сбое дежурный вовремя не получил сигнал."];
    return candidate[first][1] === "v2" ?
      ["Traffic still goes to v2 despite a rollback request.", "После запроса на откат трафик идёт на v2."] :
      ["An old job displaced the requested release.", "Старое задание вытеснило запрошенный релиз."];
  }

  function mismatch(expected, actual) {
    return expected.findIndex(([a,b], i) => a !== actual[i][0] || b !== actual[i][1]);
  }

  function compare(id, revision, steps) {
    const model = models.find(row => row.id === id);
    if (!model || !["A","B"].includes(revision) || !Array.isArray(steps) ||
        steps.length < 1 || steps.length > 8) throw new RangeError("Invalid review");
    for (const step of steps) {
      if (!model.actions.some(a => a.id === step)) throw new RangeError("Invalid action");
    }
    const play = replay[id];
    const reference = play(steps, "reference"), candidate = play(steps, revision);
    const first = mismatch(reference, candidate);
    // A counterexample is minimal by deletion if no proper non-empty
    // subsequence still fails. At most 254 subsets for eight actions.
    let minimal = first === steps.length - 1;
    for (let mask = 1; minimal && mask < (1 << steps.length) - 1; mask++) {
      const subset = steps.filter((_,i) => mask & (1 << i));
      minimal = mismatch(play(subset, "reference"), play(subset, revision)) < 0;
    }
    return {reference, candidate, first, minimal, consequence:impact(id, revision, steps, first, candidate)};
  }

  const api = {models, forCase, compare};
  if (typeof window !== "undefined") window.bgcReview = api;
  else module.exports = api;
})();
