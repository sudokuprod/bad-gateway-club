"use strict";

// Read the actual paired observation. A guess never changes a measured check.
function investigation(id, v) {
  const panel = element("div");
  panel.className = "inspect-case";
  const l = (en,ru) => isRussian() ? ru : en;
  const text = (tag,en,ru) => caption(tag, bilingual(en,ru));
  const result = element("p");
  result.setAttribute("role","status");
  const picks = element("div");
  const ask = (en,ru) => panel.append(text("strong",en,ru));
  const choose = (en,ru,ok,why,reason) => {
    const btn = text("button",en,ru);
    btn.type = "button";
    btn.onclick = () => {
      for (const other of picks.children) other.setAttribute("aria-pressed", String(other === btn));
      label(result, () => (ok ? "✓ " : "× ") + l(why,reason));
      result.dataset.ok = String(ok);
    };
    picks.append(btn);
  };
  if (id === "oom") {
    const events = v.history.filter(r => r[3]);
    const svg = document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 320 118");
    svg.setAttribute("aria-hidden","true");
    const draw = (tag, attrs, value) => {
      const item = document.createElementNS(svg.namespaceURI,tag);
      for (const [k,v] of Object.entries(attrs)) item.setAttribute(k,v);
      if (value) item.textContent = value;
      svg.append(item);
    };
    const x = t => t * 55 + 15;
    const y = n => 96 - n * .51;
    draw("path",{d:"M10 "+y(v.limit_mib)+" h295",stroke:"#ff998f","stroke-dasharray":"4 3"});
    draw("text",{x:8,y:22,fill:"#ff998f"},"128 MiB");
    for (const i of [1,2]) {
      const color = i === 1 ? "#7be4bf" : "#ffce46";
      draw("polyline",{points:v.history.map(r => x(r[0])+","+y(r[i])).join(" "),fill:"none",stroke:color,"stroke-width":2});
      for (const r of v.history) {
        draw("circle",{cx:x(r[0]),cy:y(r[i]),r:r[i]>128 ? 4 : 2,fill:color});
        if (r[i]>128) draw("text",{x:x(r[0])+5,y:Math.max(10,y(r[i])-7),fill:color},r[i]+" MiB");
        if (i===1) draw("text",{x:x(r[0])-6,y:110,fill:"#fff3cf"},r[0]+"s");
      }
    }
    const names = element("div");
    for (const role of ["importer","renderer"]) {
      const pid = v.initial_pids[role], victim = pid === events[0][3];
      names.append(element("span",role+" · PID "+pid));
      choose(role,role,victim, victim ? "The first kill occurred at 2 s. The peak at 4 s belongs to a later event." :
        "That PID died at 4 s. Read the earlier crossing.", victim ?
        "Первое завершение произошло на 2-й секунде. Максимум на 4-й относится к следующему событию." :
        "Этот PID завершился на 4-й секунде. Найдите более раннее пересечение.");
    }
    panel.append(names,svg, element("p",events.map(r=>r[0]+"s · PID "+r[3]+" → "+(r[3]+1)).join("   /   ")));
    const data=element("details");
    data.append(text("summary","RSS by second","RSS по секундам"));
    for (const [t,a,b] of v.history) {
      data.append(element("p",t+"s · importer "+a+" / renderer "+b+" MiB"));
    }
    panel.append(data);
    ask("Which worker was killed first?", "Кого OOM завершил первым?");
  } else if (id === "readonly") {
    const answers = [
      ["EROFS","Read-only mount","Том только для чтения"],
      ["EACCES","Writer permission","Нет прав записи"],
      ["EDQUOT","Team quota","Квота команды"],
      ["ENOSPC","Free blocks","Кончились блоки"]
    ];
    ask("Match both errors to their cause","Разберите оба отказа записи");
    for (const vol of v.volumes) {
      const [mount,free,quota,access] = vol.before;
      panel.append(text("p",vol.errno+" · "+mount+" · free "+free+" · quota "+quota+" · write "+access,
        vol.errno+" · "+mount+" · блоков "+free+" · квота "+quota+" · запись "+(access?"да":"нет")));
      const field = element("select");
      field.setAttribute("aria-label",vol.errno);
      const add = (value,en,ru) => {
        const option = text("option",en,ru);
        option.value = value;
        field.append(option);
      };
      add("","Choose a cause","Выберите причину");
      answers.forEach(a => add(...a));
      const feedback = element("p");
      feedback.setAttribute("role","status");
      field.onchange = () => {
        const ok = field.value === vol.errno;
        feedback.dataset.ok = String(ok);
        label(feedback, () => !field.value ? "" : ok ? l("✓ Check paid orders after retry.","✓ После повтора сверьте оплаты.") :
          l("× Check the first blocked layer.","× Найдите первый запрет на запись."));
      };
      panel.append(selectField(field), feedback);
    }
    return panel;
  } else if (id === "tfplan") {
    ask("Which plan keeps the original volume?", "Какой план сохранит исходный том?");
    for (const [k,r] of Object.entries(v.resource_changes)) {
      const c = r.change;
      const ok = c.before.id === c.after.id && !c.actions.includes("delete");
      const item = element("div");
      item.className = "plan-diff";
      item.append(element("b", k.toUpperCase()+" · "+c.actions.join(" → ")),
        element("code", (r.previous_address ? r.previous_address+" → " : "")+r.address),
        element("code",c.before.id+" → "+(c.after.id || "?")+"   /   tier "+c.before.tier+" → "+c.after.tier));
      panel.append(item);
      choose("Plan "+k.toUpperCase(),"План "+k.toUpperCase(),ok,ok ?
        "Same ID. Confirm the row checksum and an empty follow-up plan after the change." :
        "Replacement drops the paid orders. Look for an update with a stable ID.",ok ?
        "ID прежний. После применения сверьте контрольные суммы и убедитесь, что повторный план пуст." :
        "При замене пропадут оплаты. Найдите обновление с сохранением ID.");
    }
    panel.append(element("code","Σ "+v.checksum[0]), text("p",v.rows.length+" orders","Заказов · "+v.rows.length));
  } else {
    ask("SLO 99% · success within 400 ms","SLO 99% · успех за 400 мс");
    const [n,e,s] = v.clients.app;
    let totals = [0,0,0];
    for (const row of Object.values(v.clients)) totals = totals.map((v,i)=>v+row[i]);
    panel.append(text("p","Requests / errors / slow successes","Запросы / ошибки / медленные успешные ответы"));
    for (const [group,counts] of Object.entries({...v.clients,shop:totals})) {
      const [total,bad,slow] = counts;
      const rate = (100 * (1-(bad+slow)/total)).toFixed(2);
      panel.append(element("p",group+" · "+counts.join(" / ")+" · "+rate+"%"));
    }
    const fields = [["App budget","Бюджет app"],["Spent","Потрачено"]].map(([en,ru])=>{
      const wrap = text("label",en,ru);
      const input = element("input");
      input.type="number"; input.min=0; input.max=n; input.step=1;
      wrap.append(input); panel.append(wrap); return input;
    });
    const check = text("button","Check calculation","Сверить расчёт");
    check.onclick = () => {
      const limit = Math.floor(n/100);
      const ok = fields[0].valueAsNumber === limit && fields[1].valueAsNumber === e+s;
      result.dataset.ok=String(ok);
      const ratio = ((e+s)*100/n).toFixed(2)+"×";
      label(result, () => ok ? "✓ "+n+" × 1% → "+limit+" · "+e+" + "+s+" = "+(e+s)+" · "+ratio+
        (e+s>limit ? l(" · Page now"," · Вызвать дежурного") : l(" · No breach"," · Без превышения")) :
        l("× Round the allowance down. Count slow successes separately from failures.",
          "× Округлите бюджет вниз. Прибавьте медленные успешные ответы к ошибкам."));
    };
    picks.append(check);
  }
  panel.append(picks,result);
  return panel;
}
