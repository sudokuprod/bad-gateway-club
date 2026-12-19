"use strict";

// A read-only view over measured stages. The portable desk supplies fixed traces.
// The live host owns the queue and admits the next sandbox independently.
window.bgcWatch = (() => {
  const local = (en,ru) => window.ui.lang === "ru" ? ru : en;
  const titleOf = id => (window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS)[id].title;
  function make(tag, cls, value) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (value !== undefined) n.textContent = value;
    return n;
  }
  const box = cls => make("div",cls);
  const p = value => make("p","",value);
  const heading = value => make("h3","",value);
  function button(text, fn, cls) {
    const b = make("button",cls,text);
    b.type = "button";
    b.onclick = fn;
    return b;
  }
  const count = mask => mask.toString(2).split("1").length-1;
  const stamp = at => at ? at.slice(11,19)+" UTC" : "—";
  const order = (flow,i) => "B"+flow.batch+String(i+1).padStart(2,"0");
  const branches = {
    drain:["Drain the old replica","Вывести старую реплику"],
    retries:["Limit retries","Ограничить повторы"],
    backlog:["Clear the backlog","Разобрать очередь"],
    receipt:["Reconcile shipments","Сверить отгрузки"]
  };
  const notes = {
    rollout:["The gateway verifies each write with a read. Eight orders must enter the queue before dispatch.",
      "Шлюз читает каждый заказ после записи. Перед отправкой в очередь должны попасть все восемь."],
    drain:["One cycle has three slots while the new worker warms up. Each slot checks three points during the switch.",
      "Пока новый воркер прогревается, за цикл доступны три места. Для каждого проверяем три момента переключения."],
    retries:["Five slots in this cycle. Each read must recover from a 503 with just one retry.",
      "В этом цикле пять мест. Чтение после 503 должно пройти со второй попытки."],
    backlog:["The remaining orders meet a second burst. Check queue depth, retries and the completion order.",
      "На остаток очереди приходится новый всплеск. Сверьте глубину, повторы и порядок обработки."],
    receipt:["The receipt worker restarts after a lost reply. Verify the first shipment and a second purchase of the same item.",
      "Ответ потерялся, воркер квитанций перезапустился. Сверьте первую отправку и повторную покупку того же товара."]
  };
  const events = {
    start:["Start","Начало"],probe:["Probe","Проба"],edit:["Edit","Правка"],reload:["Reload","Перезапуск"],
    check:["Failed check","Проверка не прошла"],restored:["Restored","Восстановлено"],error:["Unavailable","Нет замера"]
  };
  const names = [["Shop","Магазин"],["Gateway","Шлюз"],["Queue","Очередь"],
    ["Worker","Воркер"],["Journal","Журнал"],["Shipping","Склад"]];
  function metric(name,value) {
    const item = box("watch-metric");
    item.append(make("span","",name),make("strong","",value));
    return item;
  }
  function verdict(row) {
    if (row.stale) return local("Previous result","Прошлый замер");
    if (row.passed) return local("Recovered","Восстановлено");
    return row.total ? local("Open","Сбой") : local("Awaiting check","Ждём проверку");
  }
  function queueText(r) {
    const f = r.flow;
    if (!f) return "";
    const n = count(f.done);
    return (r.id === "rollout" ? local("Read back ","Прочитано ")+n+"/8" :
      local("Queue ","Очередь ")+count(f.incoming)+" → "+count(f.pending))+
      (!r.passed ? local(" · Trial only"," · Пробный результат") : "");
  }
  function traceText(r,i) {
    const f = r.flow, bit = 1 << i;
    if (!(f.incoming & bit)) return local("Cleared earlier","Обработан ранее");
    if (r.id === "rollout") return f.done & bit ? "POST 201 → :"+(9140+f.detail[i])+" → GET 200" : local("Read-back unconfirmed","Нет подтверждения записи");
    if (r.id === "drain" || r.id === "retries") {
      if (i >= (r.id === "drain" ? 3 : 5)) return local("Next cycle","Следующий цикл");
      if (r.id === "drain") return "blue → green · "+f.detail[i]+"/3";
      if (f.detail[i]>2) return "503 × "+f.detail[i]+" · "+local("Overload","Перегрузка");
      return f.done & bit ? "503 → 200" : local("Retry unconfirmed","Повтор не подтверждён");
    }
    if (r.id === "receipt") return f.done & bit ?
      local("Lost reply → restart → original receipt","Ответ потерян → рестарт → прежний чек") :
      local("Shipment mismatch","Отгрузки расходятся");
    return f.done & bit ? local("Enqueue → FIFO → ACK","В очередь → FIFO → ACK") :
      local("Queue check failed","Очередь не прошла проверку");
  }

  function route(panel, rows) {
    const r = rows.at(-1), f = r.flow;
    if (!f) { panel.append(p(local("No order sample. Run check in Bash.","Нет замера заказов. Выполните check в Bash."))); return; }
    const stats = box("watch-stats");
    stats.append(metric(local("Stage","Этап"),rows.length+" / 3"),
      metric(r.id==="rollout" ? local("Read back","Прочитано") : local("Verified here","Прошли этап"),count(f.done)+" / "+({drain:3,retries:5}[r.id] || count(f.incoming))),
      metric(local("Awaiting dispatch","Ждут отправки"),count(f.pending)+" / 8"));
    const split = box("watch-split"), board = box("watch-board"), side = box("watch-side");
    const orders = box("watch-orders"), trail = make("ol","watch-trail"), detail = p("");
    detail.setAttribute("role","status");
    const diagram = box("watch-map");
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 600 200");
    svg.setAttribute("preserveAspectRatio","none");
    svg.setAttribute("aria-hidden","true");
    const edges = ["M86 46 H300","M300 46 H514","M514 46 V154","M514 154 H300","M300 154 H86"].map(d=>{
      const path = document.createElementNS(svg.namespaceURI,"path");
      path.setAttribute("d",d);
      svg.append(path);
      return path;
    });
    let selected = Math.max(0, Array.from({length:8},(_,i)=>i).find(i=>f.incoming & (1<<i) && !(f.done & (1<<i))) ??
      Array.from({length:8},(_,i)=>i).find(i=>f.incoming & (1<<i)) ?? 0);
    let focus = r.id === "rollout" ? 1 : r.id === "receipt" ? 4 : 3;
    const nodes = names.map((name,i)=>{
      const b = button("",()=>{ focus=i; paint(); },"watch-node");
      b.append(make("b","",local(...name)),make("span"));
      b.dataset.node = i;
      return b;
    });
    diagram.append(svg,...nodes);
    const buttons = Array.from({length:8},(_,i)=>{
      const b = button("",()=>{ selected=i; paint(); });
      b.dataset.order=i;
      orders.append(b);
      return b;
    });
    const replicas = box("watch-replicas");
    const peers = ["blue","mint","gold","rose"].map((name,i)=>{
      const b=button("",()=>{
        const samples=rows[0].flow.detail;
        const next=samples.findIndex((v,j)=>v===i+1 && j>selected);
        selected=next<0 ? samples.indexOf(i+1) : next;
        focus=1; paint();
      });
      b.dataset.peer=name;
      replicas.append(b);
      return b;
    });
    const trace = heading("");
    function paint() {
      const bit = 1 << selected;
      const first = rows[0]?.flow;
      const ack = Boolean(first?.done & bit);
      peers.forEach((b,index)=>{
        const n=first?.detail.filter(v=>v===index+1).length || 0;
        b.textContent = ":"+(9141+index)+" · "+n;
        b.setAttribute("aria-label",b.textContent+" · "+b.dataset.peer);
        b.setAttribute("aria-pressed",String(first?.detail[selected]===index+1));
        b.disabled=!n;
      });
      const pending = Boolean(f.pending & bit);
      const work = rows.slice(1).find(a=>a.flow?.done & bit);
      const journal = work?.id === "receipt";
      const inSlot = Boolean(f.incoming & bit) && selected < ({drain:3,retries:5}[r.id] || 8);
      const failure = !work && r.id !== "rollout" && inSlot;
      const states = [1,ack?1:-1,ack?1:0,work?1:failure?-1:0,journal?1:0,work?1:0];
      const wait = local("Waiting","Ожидает");
      const labels = ["#"+String(selected+1).padStart(2,"0"),ack?":"+(9140+first.detail[selected]):"× HTTP",
        !ack?"—":pending?wait:local("Taken","Забран"),
        work?"✓ "+work.id:failure?local("Stopped","Сбой"):wait,
        journal?"✓ ACK":"—",work?local("Cleared","Обработан"):wait];
      const info = [
        local("The batch contains eight synthetic orders. The ID stays the same across services.",
          "В партии восемь учебных заказов. ID сохраняется при переходе между сервисами."),
        local("Select a replica to cycle through its verified orders. Each port should own two.",
          "Выберите порт, чтобы пройти по заказам реплики. На каждой должно быть два заказа."),
        !ack ? local("This order still needs a successful write and read.",
          "Заказ ждёт успешной записи и чтения.") : pending ?
          local("Waiting for the next processing window.","Ждёт следующего окна обработки.") :
          local("No longer in the queue.","Уже вышел из очереди."),
        work ? traceText(work,selected) : local(...notes[r.id]),
        journal ? traceText(work,selected) : local("A durable receipt is checked on the retry branch only.",
          "Сохранность квитанции проверяется только на ветке повторов."),
        work ? local("Dispatch confirmed by ","Обработку подтвердил ")+work.id :
          local("No completed dispatch for this order yet.","Завершение этого заказа ещё не подтверждено.")
      ];
      nodes.forEach((b,i)=>{
        b.dataset.state=states[i];
        b.lastChild.textContent=labels[i];
        b.setAttribute("aria-pressed",String(focus===i));
      });
      edges.forEach((path,i)=>path.setAttribute("class", states[i+1] && (i!==4 || journal) ? "moving" : ""));
      // The short route skips the receipt journal on the drain path.
      diagram.dataset.direct=String(Boolean(work && !journal));
      detail.textContent=local(...names[focus])+" · "+info[focus];
      buttons.forEach((b,i)=>{
        const flag = 1<<i;
        const status = !(first?.done & flag) ? "×" : f.pending & flag ? "…" : "✓";
        b.textContent = String(i+1).padStart(2,"0")+" "+status;
        b.setAttribute("aria-pressed",String(i===selected));
        b.setAttribute("aria-label",b.textContent+" · "+order(f,i)+" · "+traceText(r,i));
      });
      trace.textContent=order(f,selected);
      trail.replaceChildren();
      for (const stage of rows) {
        const li = make("li");
        li.append(make("b","",stage.id),p(traceText(stage,selected)));
        trail.append(li);
      }
    }
    paint();
    board.append(diagram,replicas,detail);
    side.append(trace,orders,trail);
    split.append(board,side);
    panel.append(stats,split);
  }

  function summary(rows, portable, interview, fields = {}) {
    const article = make("article","watch-summary");
    article.append(heading(interview ? local("Interview brief","Для интервьюера") :
      local("Decision log","Ход смены")),p(portable ? local("Local replay · recorded checks","Локальный повтор · записанные проверки") :
      local("Linux lab · snapshot at review time","Лаборатория Linux · снимок на момент разбора")));
    for (const [i,row] of rows.entries()) {
      const block = make("section","watch-review");
      block.append(make("h4","",String(i+1).padStart(2,"0")+" / "+titleOf(row.id)));
      const status = p([verdict(row), row.total ? row.succeeded+"/"+row.total : "",
        fields.queue!==false ? queueText(row) : ""].filter(Boolean).join(" · "));
      status.className = row.passed && !row.stale ? "watch-ok" : "watch-stop";
      block.append(status);
      if (fields.queue!==false && row.flow) {
        block.append(p(local(...notes[row.id])));
        if (row.id==="rollout") {
          const counts=[1,2,3,4].map(n=>row.flow.detail.filter(peer=>peer===n).length);
          block.append(p(local("Reads by replica · ","Чтения по репликам · ")+counts.join(" / ")));
        }
        if (i && rows[i-1].flow?.pending===row.flow.incoming && row.passed) {
          block.append(p(local("Cleared in this cycle · ","Обработано за цикл · ")+count(row.flow.done)+
            local(" · Waiting · "," · Ждут · ")+count(row.flow.pending)));
        }
      }
      if (fields.actions!==false && row.choice)
        block.append(make("strong","",local("Decision · ","Решение · ")+local(...branches[row.choice])));
      if (fields.actions!==false && row.actions?.length) {
        const list = make("ol","watch-log");
        for (const action of row.actions) {
          const li = make("li");
          if (portable) li.textContent = (action===1 ? "✓ " : "× ")+local(...REPAIRS[row.id][action===1?1:0]);
          else li.textContent = stamp(action.at)+" · "+local(...events[action.kind]);
          list.append(li);
        }
        block.append(list);
      }
      if (fields.tests!==false && row.tests?.length) {
        const ul = make("ul","watch-tests");
        for (const item of row.tests) ul.append(make("li","",(item.ok?"✓ ":"× ")+proofText(item.name)));
        block.append(ul);
      }
      article.append(block);
    }
    if (interview && fields.questions!==false) {
      article.append(heading(local("Questions for the engineer","Вопросы инженеру")));
      const ul = make("ul");
      const specifics={
        oom:["Which worker died before the largest peak?","Кто завершился до самого большого пика?"],
        readonly:["Can free space and a rejected write coexist?","Почему запись не проходит при наличии свободного места?"],
        tfplan:["How would you verify a late payment after renaming storage?","Как проверить позднюю оплату после переименования тома?"],
        slo:["Would you page after two failures out of 249 requests?","Нужна ли тревога после двух ошибок на 249 запросов?"],
        rollout:["Why can eight successful reads hide a missing replica?","Как восемь успешных чтений могут скрыть пропавшую реплику?"],
        backlog:["How would you spot a queue that empties by dropping orders?","Как отличить обработанные заказы от выброшенных из очереди?"],
        receipt:["How did you distinguish a lost receipt from a second purchase?","Как отличить потерянный ответ от второй покупки?"]
      };
      const last=specifics[rows.at(-1).id];
      const prompts = [local("What evidence ruled out your second hypothesis?","Какое наблюдение исключило вторую гипотезу?"),
        rows.length>1 ? local("Which orders waited another cycle and why?","Какие заказы ждали ещё один цикл и почему?") :
          local("Which customer operation would you retry after a restart?","Какую операцию клиента повторить после рестарта?"),
        local("What would trigger a rollback?","При каком сигнале вы откатите правку?")];
      if (last) prompts.splice(1,0,local(...last));
      prompts.forEach(q=>ul.append(make("li","",q)));
      article.append(ul);
    }
    return article;
  }

  function save(article) {
    // Rebuild a printable document from visible, allowlisted lines. No scripts,
    // service handles, note fields, commands, IDs or hidden case solutions.
    const doc = document.implementation.createHTMLDocument("Bad Gateway Club");
    doc.documentElement.lang = window.ui.lang;
    const policy = make("meta");
    policy.httpEquiv = "Content-Security-Policy";
    policy.content = "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";
    const charset = make("meta");
    charset.setAttribute("charset","utf-8");
    const viewport = make("meta");
    viewport.name = "viewport"; viewport.content = "width=device-width,initial-scale=1";
    doc.head.prepend(charset,policy,viewport);
    const printStyle = "body{font:17px/1.5 system-ui;color:#291d22;max-width:45em;padding:1em;margin:auto;background:#fff5d8}h1{color:#163f9f}section{border-top:2px solid;padding-block:1em;break-inside:avoid}h4{font-size:1.25em;margin:0}.watch-ok{color:#00634c}.watch-stop{color:#ac2a20}li,p{overflow-wrap:anywhere}@media print{body{background:white}}";
    doc.body.append(make("h1","","Bad Gateway Club"),doc.importNode(article,true));
    const blob = new Blob(["<!doctype html>",doc.documentElement.outerHTML.replace("</head>","<style>"+printStyle+"</style></head>")],{type:"text/html;charset=utf-8"});
    const link = make("a");
    link.download="bgc-interview.html"; link.href=URL.createObjectURL(blob);
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),5000);
  }

  const profiles = {
    burst:["Burst","Всплеск"],steady:["Steady","Ровно"],ramp:["Ramp","Разгон"]
  };
  const phases = [["Before","До"],["After","После"]];
  const rate = row => row.passed * 1e6 / row.elapsedUs;
  const speed = row => rate(row).toFixed(2) + local(" orders/s"," зак/с");
  function load(panel,profile,change) {
    const tools = box("watch-tools");
    for (const [id,label] of Object.entries(profiles)) {
      const b = button(local(...label),()=>change(id));
      b.setAttribute("aria-pressed",String(id===profile));
      b.dataset.profile=id;
      tools.append(b);
    }
    const pair = WATCH.waves[profile];
    const max = Math.max(...pair.flatMap(r=>r.pairs));
    const graph = box("watch-load");
    const detail = p("");
    detail.setAttribute("role","status");
    const desc = {burst:["2 paced, 8 consecutive, 2 after a pause","2 с интервалом, 8 подряд, 2 после паузы"],
      steady:["250 ms between pairs","250 мс между парами"],ramp:["500 to 25 ms between pairs","От 500 до 25 мс между парами"]};
    panel.append(tools,p(local(...desc[profile])+" · POST + GET /orders"));
    const cells = [];
    function inspect(n) {
      cells.forEach((b,i)=>b.setAttribute("aria-pressed",String(i%12===n)));
      detail.textContent=local("Order ","Заказ ")+(n+1)+" · "+pair.map(r=>(r.pairs[n]/1000).toFixed(2)).join(" → ")+local(" ms"," мс");
    }
    for (const [i,row] of pair.entries()) {
      if (i===1) graph.append(make("strong","watch-marker",local("↑ Route applied and verified","↑ Маршрут применён и проверен")));
      const group = box("watch-series");
      group.append(make("strong","",local(...phases[i])+" · "+row.passed+"/12 · "+speed(row)+
        " · p95 "+(row.p95/1000).toFixed(2)+local(" ms"," мс")));
      const bars = box("watch-bars");
      row.pairs.forEach((us,n)=>{
        const b = button("",()=>inspect(n));
        b.setAttribute("aria-label",(n+1)+" · "+local(...phases[i])+" · "+(us/1000).toFixed(2)+" ms");
        const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
        svg.setAttribute("viewBox","0 0 16 70");
        svg.setAttribute("preserveAspectRatio","none");
        svg.setAttribute("aria-hidden","true");
        const bar = document.createElementNS(svg.namespaceURI,"rect");
        const h = Math.max(2,70*us/max);
        for (const [k,v] of Object.entries({x:1,y:70-h,width:14,height:h,fill:i?"#7be4bf":"#ff998f"})) bar.setAttribute(k,v);
        svg.append(bar);
        b.append(svg,make("span","",n+1));
        cells.push(b);
        bars.append(b);
      });
      group.append(bars);
      graph.append(group);
    }
    inspect(0);
    graph.append(detail);
    panel.append(graph,p(local("Recorded checkout runs. Bars show write + read latency. Throughput counts confirmed orders including pauses. These runs do not measure peak capacity.",
      "Запись двух прогонов оформления. Высота столбца — время записи и чтения. Скорость учитывает подтверждённые заказы и паузы. Предел мощности по такой пробе определить нельзя.")));
  }

  function portableRow(id, phase=0, actions=[]) {
    const data = FIELD[id][0].reports[phase];
    return {id,phase,actions,passed:data.passed,total:data.checks.length,
      succeeded:data.checks.filter(r=>r.ok).length, tests:data.passed ? data.checks : [],
      flow:WATCH.stages[id][phase]};
  }
  let exercise;
  function show({rows, page="map", portable=false}={}) {
    if (portable) {
      exercise ||= [portableRow("rollout")];
      rows = exercise;
    }
    const dialog = make("dialog","watch");
    const head = box("watch-head");
    const title = make("h2","",local("On call","Дежурство"));
    title.id="watch-title";
    const tag = make("small","",portable ? local("Bad Gateway Club / Replay","Bad Gateway Club / Повтор") :
      local("Bad Gateway Club / Snapshot","Bad Gateway Club / Снимок"));
    const cap = box("");
    cap.append(tag,title);
    const close = button(local("Close","Закрыть"),()=>dialog.close());
    const controls=box("watch-control");
    if (portable) {
      const language=button(local("RU","EN"),()=>{
        const orderIndex=body.querySelector('[data-order][aria-pressed="true"]')?.dataset.order;
        const focus=body.querySelector('[data-node][aria-pressed="true"]')?.dataset.node;
        window.ui.set(local("ru","en"));
        language.textContent=local("RU","EN");
        close.textContent=local("Close","Закрыть");
        tag.textContent=local("Bad Gateway Club / Replay","Bad Gateway Club / Повтор");
        for (const b of nav.children) b.textContent=local(...pages[b.dataset.page]);
        draw();
        if (orderIndex) body.querySelector('[data-order="'+orderIndex+'"]')?.click();
        if (focus) body.querySelector('[data-node="'+focus+'"]')?.click();
      });
      language.id="watch-language";
      controls.append(language);
    }
    controls.append(close);
    head.append(cap,controls);
    const nav = box("watch-tools watch-nav"), body = box("watch-view");
    dialog.setAttribute("aria-labelledby","watch-title");
    dialog.append(head,nav,body);
    dialog.onclose=()=>dialog.remove();
    document.body.append(dialog);
    let profile = "burst";
    const fields = {queue:true,actions:true,tests:true,questions:true};
    const pages = {map:["Orders","Заказы"],log:["Shift review","Итоги смены"],
      load:["Load","Нагрузка"],review:["Interviewer","Интервьюер"]};
    const navigate = (id,focus=true) => {
      page=id;
      draw();
      dialog.scrollTop=0;
      if (focus) nav.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
    };
    for (const [id,n] of Object.entries(pages)) {
      if (id==="load" && !portable || id==="map" && !rows[0].flow) continue;
      const b=button(local(...n),()=>navigate(id));
      b.dataset.page=id;
      nav.append(b);
    }
    function actions(r) {
      const bar=box("watch-step");
      bar.append(heading(titleOf(r.id)),p(local(...notes[r.id])));
      if (r.phase===1 && rows.length===3) {
        bar.replaceChildren(heading(local("All eight orders accounted for","Все восемь заказов обработаны")),
          p(local("Select an order to follow it across the three stages.",
            "Выберите заказ, чтобы проследить его через все три этапа.")));
      }
      if (r.phase===2) {
        const failed = FIELD[r.id][0].reports[2].checks.find(c=>!c.ok);
        const reason=p("× "+proofText(failed.name)+" · "+proofText(failed.detail));
        reason.className="watch-stop";
        reason.setAttribute("role","alert");
        bar.append(reason);
      }
      const buttons=box("watch-tools");
      if (!r.passed) {
        const order = ["drain","receipt"].includes(r.id) ? [1,2] : [2,1];
        for (const phase of order) {
          const b=button(local(...REPAIRS[r.id][phase===1?1:0]),()=>{
            rows[rows.length-1]=portableRow(r.id,phase,[...r.actions,phase].slice(-30));
            if (phase===1 && rows.length===3) return navigate("log");
            draw();
            const next=body.querySelector(".watch-step button");
            next?.focus();
          });
          b.dataset.plan=phase;
          buttons.append(b);
        }
      } else if (rows.length<3) {
        const next = rows.length===1 ? ["drain","retries"] : [r.id==="drain"?"backlog":"receipt"];
        bar.append(p(local("✓ Service and cold start verified. Choose the next dispatch window.",
          "✓ Сервис и холодный старт проверены. Выберите следующий этап.")));
        for (const id of next) {
          const b=button(local(...branches[id])+" · "+(id==="drain"?"3":id==="retries"?"5":count(r.flow.pending))+
            local(" orders",id==="retries" || id==="backlog" ? " заказов" : " заказа"),()=>{
            r.choice=id;
            rows.push(portableRow(id));
            navigate("map");
          },"watch-primary");
          b.dataset.branch=id;
          buttons.append(b);
        }
      } else buttons.append(button(local("Review shift","Разобрать смену"),()=>navigate("log"),"watch-primary"));
      bar.append(buttons);
      body.append(bar);
    }
    function draw() {
      const r=rows.at(-1);
      const review=page==="review";
      const finished=rows.length===3 && r.passed && !r.stale && r.flow?.complete && r.flow.pending===0;
      for (const b of nav.children) b.setAttribute("aria-pressed",String(b.dataset.page===page));
      title.textContent=page==="map" ? local("Order route","Путь заказа") :
        review ? local("Interview","Собеседование") : page==="log" && finished ?
          local("Shift complete","Смена закрыта") : local(...pages[page]);
      body.replaceChildren();
      if (page==="load") {
        load(body,profile,id=>{ profile=id; draw(); body.querySelector('[data-profile="'+id+'"]').focus(); });
      } else if (page==="map") {
        route(body,rows);
        if (portable) actions(r);
        else body.append(p(verdict(r)+" · "+local(...notes[r.id])+" "+local("Inspect IDs with handoff in Bash.",
          "Проверить ID можно командой handoff в Bash.")));
      } else {
        let article = summary(rows,portable,review,review ? fields : {});
        if (review) {
          const form=make("fieldset","watch-fields");
          form.append(make("legend","",local("Include in this brief","Включить в сводку")));
          for (const [key,label] of Object.entries({queue:["Queue","Очередь"],actions:["Timeline","Хронология"],
              tests:["Checks","Проверки"],questions:["Questions","Вопросы"]})) {
            if (key==="queue" && !rows.some(r=>r.flow)) continue;
            const field=make("label");
            const input=make("input");
            input.type="checkbox";
            input.checked=fields[key];
            input.dataset.field=key;
            input.onchange=()=>{
              fields[key]=input.checked;
              const next=summary(rows,portable,true,fields);
              article.replaceWith(next); article=next;
            };
            field.append(input,local(...label)); form.append(field);
          }
          body.append(form);
        }
        body.append(article);
        if (review) {
          const saveButton=button(local("Save standalone HTML","Сохранить HTML"),()=>save(article),"watch-primary");
          saveButton.id="watch-save";
          body.append(p(local("Only the visible brief is included. No terminal, personal notes or order numbers.",
            "В файл войдёт только показанная сводка. Команды, личные заметки и номера заказов останутся здесь.")),saveButton);
        } else if (portable) {
          body.append(button(local("Restart shift","Начать смену заново"),()=>{
            rows.splice(0,rows.length,portableRow("rollout"));
            navigate("map");
          },"watch-primary"));
        }
      }
    }
    draw();
    dialog.showModal();
  }
  return {show,queueText,rate,speed,profiles};
})();
