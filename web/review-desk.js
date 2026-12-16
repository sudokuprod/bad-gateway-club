"use strict";

// Only named operations in the simulator can be replayed. No Bash or HTTP
// connection is involved. A tab may remember the shortest witnessed failures.
window.reviewDesk = ({body, close}, catalog, {action, element, block, local}) => {
  const {models, forCase, compare} = window.bgcReview;
  const dialog = body.closest("dialog");
  dialog.classList.add("review-panel");
  const lang = pair => local(...pair);
  const title = element("label",local("Exercise","Задание"));
  const picker = element("select");
  picker.id = "review-topic";
  title.append(selectField(picker));
  const record = "bgc_review_examples_v1";
  const solved = new Map(), drafts = new Map();
  const slot = (topic, patch) => topic.id + "/" + patch;
  // Validate saved examples against the current model before showing a mark.
  try {
    const raw = sessionStorage.getItem(record);
    const entries = raw && raw.length < 4096 ? JSON.parse(raw) : {};
    for (const topic of models) for (const key of ["A","B"]) {
      const id = slot(topic,key);
      const proof = entries[id];
      if (!Array.isArray(proof)) continue;
      try {
        if (compare(topic.id, key, proof).minimal) solved.set(id,proof);
      } catch { /* Older exercise format. */ }
    }
  } catch { /* Reviews also work with browser storage disabled. */ }

  let model = models.find(m => m.id === forCase(catalog.info().selected)) || models[0];
  let revision = "A", steps = [], report = null;
  const id = () => slot(model,revision);
  const label = key => lang(model.actions.find(a => a.id === key).label);
  const description = element("p"), code = element("pre"), prompt = element("strong");
  const revisions = block("review-choices"), actions = block("study-line review-events");
  const edits = block("review-edits"), stats = element("small"), count = element("span");
  const compareBtn = action(local("Compare results","Сравнить результаты"), measure,true);
  compareBtn.id = "compare-revision";
  const undo = action(local("Undo","Отменить"), () => remove(steps.length - 1));
  const reset = action(local("Reset","Сначала"), () => { steps = []; draw(); });
  const sequence = block("review-sequence");
  const output = block("study-review");
  const announce = element("span");
  announce.className = "review-announce";
  announce.setAttribute("role","status");
  const left = block("review-brief"), right = block("review-test");
  const reel = block("review-rule");
  const top = block("review-toolbar");
  const heading = element("h3", local("Build a test","Соберите проверку"));
  const name = element("div", local("Proposed logic","Логика правки"));
  const again = action(local("Load example","Мой пример"), () => {
    steps = [...solved.get(id())]; draw(); measure();
  });
  const small = element("small", local("Browser exercise. No new container. Lab scores stay separate.",
    "Упражнение в браузере. Новый контейнер не создаётся. Прогресс лабораторий учитывается отдельно."));
  const note = element("small",local("Click any step to remove it. Find a difference that disappears if you shorten the test.",
    "Чтобы убрать шаг, нажмите на него. Найдите различие, которое исчезает при сокращении проверки."));
  function badges() {
    stats.textContent = local("Minimal tests in this tab","Минимальные примеры во вкладке") +
      " · " + solved.size + "/" + (models.length * 2);
    for (const option of picker.options) {
      const topic = models.find(m => m.id === option.value);
      const n = ["A","B"].filter(k => solved.has(slot(topic,k))).length;
      option.textContent = lang(topic.title) + (n ? " · " + n + "/2" : "");
    }
    for (const button of revisions.children) {
      const key = button.dataset.revision;
      button.textContent = local("Patch ","Правка ") + key + (solved.has(slot(model,key)) ? " ✓" : "");
      button.setAttribute("aria-pressed", String(key === revision));
    }
    again.hidden = !solved.has(id()) || steps.join() === solved.get(id()).join();
  }
  function remove(i) {
    steps.splice(i,1);
    draw();
    (sequence.children[Math.min(i,steps.length-1)] || actions.firstChild).focus({preventScroll:true});
  }
  function draw() {
    report = null;
    drafts.set(model.id, {steps,revision});
    badges();
    code.textContent = model.patches[revision].code;
    prompt.textContent = lang(model.patches[revision].question);
    count.textContent = steps.length + " / 8";
    for (const button of actions.children) button.disabled = steps.length >= 8;
    compareBtn.disabled = undo.disabled = reset.disabled = !steps.length;
    sequence.replaceChildren();
    for (const [i,key] of steps.entries()) {
      const step = action((i+1) + " · " + label(key), () => remove(i));
      step.setAttribute("aria-label",local("Remove step ","Удалить шаг ") + (i+1) + " · " + label(key));
      const x = element("span","×");
      x.setAttribute("aria-hidden","true");
      step.append(x);
      sequence.append(step);
    }
    if (!steps.length) sequence.append(element("p",local("Pick the first action above","Выберите первое действие выше")));
    output.replaceChildren();
    delete output.dataset.found;
    announce.textContent = local("Steps","Шаги") + " · " + count.textContent;
  }
  function load() {
    const draft = drafts.get(model.id);
    steps = draft?.steps || [];
    revision = draft?.revision || "A";
    picker.value = model.id;
    description.textContent = lang(model.brief);
    actions.replaceChildren();
    for (const op of model.actions) {
      const button = action(lang(op.label), () => {
        if (steps.length < 8) { steps.push(op.id); draw(); }
        if (steps.length === 8) compareBtn.focus();
      });
      button.dataset.event = op.id;
      actions.append(button);
    }
    draw();
  }
  function measure() {
    if (!steps.length) return;
    report = compare(model.id, revision, steps);
    const found = report.first >= 0;
    if (report.minimal && (solved.get(id())?.length ?? 9) > steps.length) {
      solved.set(id(),steps.slice());
      try { sessionStorage.setItem(record,JSON.stringify(Object.fromEntries(solved))); } catch { /* Tab only. */ }
      badges();
    }
    output.dataset.found = String(found);
    const verdict = !found ? local("No difference yet","Различий пока нет") :
      (report.minimal ? local("Minimal test","Минимальный пример") :
        local("Try a shorter test","Сократите проверку")) +
        local(" · first difference at step "," · первое различие на шаге ") + (report.first + 1);
    const rail = block("review-rail"), readings = block("review-readings");
    rail.setAttribute("role","group");
    rail.setAttribute("aria-label",local("Inspect each step","Результаты по шагам"));
    const caption = element("strong");
    const detail = element("p");
    const show = i => {
      detail.textContent = !found || i === report.first ? lang(report.consequence) :
        rail.children[i].dataset.diff === "true" ?
          local("The states differ. Go back to the first difference to trace its cause.",
            "Состояния различаются. Вернитесь к первому расхождению, чтобы найти причину.") :
          local("Both results match at this step.", "На этом шаге результаты совпадают.");
      for (const [j,btn] of [...rail.children].entries()) btn.setAttribute("aria-pressed",String(i === j));
      caption.textContent = local("Step ","Шаг ") + (i+1) + " · " + label(steps[i]);
      readings.replaceChildren();
      for (const [key,labelText] of [["reference",local("Reference","Эталон")],["candidate",local("Patch ","Правка ")+revision]]) {
        const card = block("review-reading");
        card.append(element("strong",labelText));
        for (const [n,col] of model.columns.entries()) {
          const raw = report[key][i][n];
          const value = element("code",raw);
          // Keep the two cohorts aligned instead of wrapping a combined trace mid-value.
          if (model.id === "modelgate" && n === 0) {
            value.textContent = raw.replace(" / ","\n").replace(/ · (\d+\/8)$/,"\nID    · $1");
          }
          if (report.reference[i][n] !== report.candidate[i][n]) value.className = "different";
          card.append(element("small",lang(col)),value);
        }
        readings.append(card);
      }
      announce.textContent = verdict + ". " + caption.textContent + ". " + readings.innerText;
    };
    for (const [i,key] of steps.entries()) {
      const differs = report.reference[i].some((v,n) => v !== report.candidate[i][n]);
      const btn = action((i+1) + (differs ? " ≠" : " ="), () => show(i));
      btn.dataset.step = i;
      btn.dataset.diff = String(differs);
      btn.setAttribute("aria-label",(i+1) + " · " + label(key) + (differs ?
        local(" · different"," · различие") : local(" · equal"," · совпало")));
      rail.append(btn);
    }
    rail.onkeydown = event => {
      const direction = {ArrowLeft:-1,ArrowRight:1}[event.key];
      if (!direction) return;
      event.preventDefault();
      const btn = rail.children[(Number(event.target.dataset.step)+steps.length+direction)%steps.length];
      btn.focus();
      btn.click();
    };
    output.replaceChildren(element("h3", verdict),rail,caption,readings,detail);
    show(found ? report.first : steps.length-1);
    if (report.minimal) {
      const next = action(local("Next patch","Следующая правка"), () => {
        const remaining = models.flatMap(m => ["A","B"].map(key=>[m,key])).filter(([m,k])=>!solved.has(slot(m,k)));
        const target = remaining.find(([m])=>m === model) || remaining[0];
        if (!target) return;
        [model,revision] = target;
        drafts.set(model.id,{steps:[],revision});
        load();
        revisions.querySelector("[aria-pressed=true]").focus();
      },true);
      next.hidden = solved.size === models.length * 2;
      const follow = block("study-line");
      const lab = model.lab || model.id;
      const practice = action(local("Select Linux lab · ","Выбрать лабораторию Linux · ") + lab, () => {
        close();
        catalog.select(lab);
      });
      follow.append(next,practice);
      output.append(follow);
    }
    output.scrollIntoView({block:"nearest"});
  }

  for (const topic of models) {
    const option = element("option");
    option.value = topic.id;
    picker.append(option);
  }
  picker.onchange = () => { model = models.find(m => m.id === picker.value); load(); };
  for (const key of ["A","B"]) {
    const button = action("", () => { if (revision !== key) { revision = key; draw(); } });
    button.dataset.revision = key;
    revisions.append(button);
  }
  reel.append(name,code,prompt);
  left.append(title,description,revisions,reel,again,stats,small);
  edits.append(compareBtn,undo,reset);
  top.append(heading,count);
  right.append(top,actions,sequence,edits,note,output,announce);
  body.append(left,right);
  load();
};
