"use strict";

// Only the offline showcase includes these synthetic, read-only experiments.
// No terminal, report upload, host selection or service connection is needed.
(() => {
  const versions = new Map();
  const version = id => versions.get(id) || 0;
  window.fieldPair = id => FIELD[id][version(id)].reports;
  window.fieldReplay = (id, imported) => {
    const box = $("#field-replay");
    box.hidden = imported;
    if (imported) return;
    $("#samples").hidden = true;
    const run = version(id);
    const key = id + "-" + run;
    if (box.dataset.key === key) return;
    box.dataset.key = key;
    const capture = FIELD[id][run];
    const steps = window.LESSONS[id];
    const seen = new Set();
    // Require a probe that can actually separate the two explanations.
    const decisive = ({checkout:3, rates:3, stock:3, space:3, events:4, returns:3,
      queue:2, prices:3, deploy:3, ledger:3, artifact:3, zombies:3})[id] || 4;
    const head = element("div");
    head.className = "field-head";
    const title = caption("h2", bilingual("Investigate the incident", "Разберите сбой"));
    const other = caption("button", bilingual("Other cause", "Другая причина"));
    other.id = "field-next";
    other.onclick = () => {
      versions.set(id, 1-run);
      now.phase = 0;
      renderReport();
      $("#field-next").focus({preventScroll:true});
    };
    head.append(title, other);
    const lead = caption("p", () => (isRussian() ? "Запись из лаборатории · " : "Lab recording · ") +
      TRAINING[id].scope[Number(isRussian())]);
    const toolbar = element("div");
    toolbar.className = "field-actions";
    const screen = element("div");
    screen.className = "field-screen";
    const command = element("code");
    const output = element("pre");
    output.tabIndex = 0;
    output.setAttribute("role", "region");
    label(output, bilingual("Recorded output", "Записанный вывод"), "aria-label");
    const raw = element("details");
    raw.append(caption("summary", bilingual("Full command output", "Полный вывод команды")));
    const signals = element("div");
    screen.append(command, signals, raw);
    const views = new Map();
    const note = element("p");
    note.className = "field-note";
    note.setAttribute("role","status");
    const question = element("div");
    question.className = "proof";
    const diagnose = caption("button", bilingual("Test your diagnosis", "Обосновать диагноз"));
    diagnose.id = "field-prove";
    const result = element("div");
    result.className = "field-result";
    result.hidden = true;
    const evidence = element("p");
    evidence.setAttribute("role","status");
    const plan = (run && SECOND_REPAIRS[id]) || REPAIRS[id];
    const prompt = caption("strong", bilingual("Which change would you try?", "Какую правку попробуете?"));
    const options = element("div");
    options.className = "field-plans";
    const tryPartial = caption("button", bilingual(...plan[0]));
    const tryFull = caption("button", bilingual(...plan[1]));
    const order = Math.random() < .5 ? [tryPartial, tryFull] : [tryFull, tryPartial];
    for (const button of order) button.setAttribute("aria-pressed", "false");
    options.append(...order);
    const again = caption("button", bilingual("Back to the incident", "Вернуться к сбою"));
    const report = caption("button", bilingual("Inspect checks", "Открыть проверки"));
    tryPartial.id = "field-partial";
    tryFull.id = "field-full";
    again.id = "field-reset";
    report.id = "field-checks";
    report.onclick = () => $("#result").focus();
    const measured = phase => {
      now.phase = phase;
      renderReport();
      const rows = capture.reports[phase].checks;
      const miss = rows.find(row => !row.ok);
      label(evidence, () => {
        if (phase === 1) return (isRussian() ? "Восстановлено · " : "Recovered · ") +
          proofText(rows[0].detail) + " · " + rows.length + "/" + rows.length;
        return (isRussian() ? "Проверка не прошла · " : "Failed check · ") +
          proofText(miss.name) + ". " + proofText(miss.detail);
      });
      tryPartial.setAttribute("aria-pressed", String(phase === 2));
      tryFull.setAttribute("aria-pressed", String(phase === 1));
      report.hidden = again.hidden = false;
      evidence.className = phase === 1 ? "pass" : "fail";
      if (phase === 1) $("#review").open = true;
      evidence.scrollIntoView({block:"nearest"});
    };
    tryPartial.onclick = () => measured(2);
    tryFull.onclick = () => measured(1);
    again.onclick = () => {
      box.dataset.key = "";
      now.phase = 0;
      renderReport();
      $(".field-actions button").focus();
    };
    report.hidden = again.hidden = true;
    result.append(prompt, options, evidence, report, again);
    const inspect = index => {
      seen.add(index);
      [...toolbar.children].forEach((btn, i) => {
        btn.setAttribute("aria-pressed", String(index === i));
        btn.classList.toggle("inspected", seen.has(i));
      });
      command.textContent = "$ " + steps[index].command;
      if (!views.has(index)) views.set(index, recordedSignals(id, index, capture));
      const view = views.get(index);
      raw.hidden = !view;
      raw.open = false;
      signals.replaceChildren(...(view ? [view] : []));
      (view ? raw : screen).append(output);
      output.textContent = capture.output[index];
      output.scrollTop = 0;
      label(note, () => steps[index][window.ui.lang][1]);
      diagnose.disabled = !seen.has(decisive - 1);
      const next = steps[decisive - 1];
      label(diagnose, diagnose.disabled ?
        () => (isRussian() ? "Для диагноза откройте " : "For a diagnosis open ") +
          decisive + " · " + next[window.ui.lang][0] :
        bilingual("Test your diagnosis", "Обосновать диагноз"));
    };
    steps.forEach((step, i) => {
      const probe = caption("button", () => (i+1) + " · " + step[window.ui.lang][0]);
      probe.onclick = () => inspect(i);
      toolbar.append(probe);
    });
    diagnose.onclick = () => {
      diagnose.hidden = true;
      evidenceQuestion(question, id, run, () => {
        result.hidden = false;
        order[0].focus({preventScroll:true});
        result.scrollIntoView({block:"nearest"});
      }).focus();
    };
    box.replaceChildren(head, lead, toolbar, screen, note, diagnose, question, result);
    inspect(0);
  };

  window.addEventListener("DOMContentLoaded", () => {
    $("#import").hidden = true;
    document.ondrop = event => event.preventDefault();
    document.ondragover = event => event.preventDefault();
    $("#file").disabled = true;
    const copyLink = caption("button", bilingual("Copy link", "Ссылка на задание"));
    copyLink.id = "field-link";
    copyLink.hidden = location.protocol === "file:";
    copyLink.onclick = async () => {
      const url = new URL(location.pathname, location.origin);
      url.hash = "lab=" + now.id;
      const status = $("#status");
      try {
        await navigator.clipboard.writeText(url.href);
        label(copyLink, bilingual("Copied", "Скопировано"));
        status.textContent = copyLink.textContent;
        setTimeout(() => label(copyLink, bilingual("Copy link", "Ссылка на задание")), 1600);
      } catch {
        message(url.href);
      }
    };
    const watch = caption("button",bilingual("On call","Дежурство"));
    watch.id="field-watch";
    watch.onclick=()=>window.bgcWatch.show({portable:true});
    $("#import").after(watch,copyLink);
    if (location.hash==="#watch") watch.click();
    label("#try-lab", bilingual("Explore both recorded shifts", "Открыть обе записи смены"));
    // The full guided command path is useful to Linux users too. Keep it
    // folded so the exercise can be played from a file on a phone.
    const setup = element("details");
    setup.id = "field-setup";
    setup.append(caption("summary", bilingual("Run locally with Docker", "Локальный запуск с Docker")));
    const intro = $("#lab-intro");
    const content = [...intro.children].filter(child => !["quality-trial","field-replay"].includes(child.id));
    setup.append(...content);
    intro.append(setup);
  });
})();
