"use strict";

window.bgcContainers = function ({request, openLab, pick, limitReached, pauseFailed}) {
  const prior = document.getElementById("containers");
  if (prior?.open) return;
  prior?.remove();

  const dialog = element("dialog");
  dialog.id = "containers";
  dialog.className = "study-sheet";
  dialog.setAttribute("aria-labelledby", "containers-heading");
  const top = element("div");
  top.className = "study-top";
  const heading = element("h2", pick("Containers", "Контейнеры"));
  heading.id = "containers-heading";
  const close = button("close", pick("Close", "Закрыть"), () => dialog.close());
  const body = element("div");
  body.className = "study-content";
  const status = element("div");
  status.setAttribute("role", "status");
  top.append(heading, close);
  dialog.append(top, status, body);
  document.body.append(dialog);

  let inventory, cancel, busy = false;

  function button(action, label, run, style) {
    const node = element("button", label);
    node.type = "button";
    node.dataset.action = action;
    if (style) node.className = style;
    node.onclick = event => {
      if (!busy && dialog.open && node.isConnected && event.detail < 2) run();
    };
    return node;
  }

  function showError(reason) {
    const messages = {
      busy: pick("Another shell is using this container. Close it and refresh.",
        "Контейнер занят другой оболочкой. Закройте её и обновите список."),
      stale: pick("The list has expired. Refresh it before trying again.",
        "Список устарел. Обновите его и повторите действие."),
      changed: pick("The container changed. Refresh the list to check its state.",
        "Состояние контейнера изменилось. Обновите список перед следующим действием."),
      protected: pick("Remove the repeat attempt first, then refresh the list.",
        "Сначала удалите повторную попытку, затем обновите список."),
      docker: pick("Check that Docker is running, then refresh the list.",
        "Убедитесь, что Docker запущен, и обновите список.")
    };
    const error = element("p", messages[reason] || pick(
      "Couldn’t read the container state. Refresh the list to check what changed.",
      "Не удалось получить состояние контейнеров. Обновите список, чтобы проверить, что изменилось."));
    error.setAttribute("role", "alert");
    const retry = refreshButton();
    body.replaceChildren(error, retry);
    retry.focus();
  }

  async function send(action, value, item) {
    if (busy) return;
    busy = true;
    cancel = null;
    body.setAttribute("aria-busy", "true");
    status.textContent = action === "inventory" ? pick("Reading containers…", "Загружаем список…")
      : pick("Checking container state…", "Проверяем состояние контейнера…");
    dialog.querySelectorAll("button").forEach(node => { node.disabled = true; });
    let result;
    try {
      result = await (action === "inventory" ? request(action) : request(action, value));
    } catch {
      result = {error: "unavailable"};
    }
    if (action === "pause" && result?.choose) return; // The host is opening the catalogue.
    busy = false;
    close.disabled = false;
    body.removeAttribute("aria-busy");
    status.textContent = "";
    if (!dialog.open) return;
    if (result?.error) return showError(result.error);
    if (action === "discard" && result?.confirm) return warn(item, result.confirm);
    if (!Array.isArray(result?.items) || action === "discard") return showError("unavailable");

    inventory = result;
    showList();
  }

  function refreshButton() {
    return button("refresh", pick("Refresh", "Обновить"), () => send("inventory"));
  }

  function warn(item, token) {
    const removing = Boolean(token);
    const title = element("h3", removing ? pick("Delete this container?", "Удалить контейнер?")
      : pick("End this shell and pause?", "Завершить сеанс Bash и поставить на паузу?"));
    title.id = "containers-warning";
    const hint = element("p", removing
      ? pick("All files in this container will be lost. This can’t be undone.",
        "Все файлы в этом контейнере будут удалены без возможности восстановления.")
      : pick("The current Bash shell will close. Files will stay in the container.",
        "Текущая оболочка Bash закроется. Файлы останутся в контейнере."));
    hint.id = "containers-consequence";
    // A discard preview retires all handles, even if the user decides to keep the files.
    cancel = removing ? () => send("inventory") : showList;
    const back = button("cancel", pick("Cancel", "Отмена"), cancel);
    const confirm = removing
      ? button("confirm", pick("Delete", "Удалить"), () => send("confirm", token), "container-danger")
      : button("confirm", pick("Pause", "На паузу"), () => send("pause", item.handle), "study-primary");
    const controls = element("div");
    controls.className = "study-line";
    controls.append(back, confirm);
    const name = element("code", item.name);
    name.id = "containers-target";
    body.replaceChildren(title, name, hint, controls);
    back.setAttribute("aria-describedby", "containers-warning containers-target containers-consequence");
    back.focus();
  }

  function row(item) {
    const entry = element("li");
    entry.dataset.container = item.slot;
    entry.dataset.state = item.state;
    const label = element("div");
    const details = window.ui.lang === "ru" ? window.RU_CASES : INCIDENTS;
    label.append(element("strong", details?.[item.case]?.title || item.case), element("code", item.name));
    const states = {
      running: pick("Running", "Работает"), paused: pick("Paused", "На паузе"),
      exited: pick("Stopped", "Остановлен"), created: pick("Created", "Создан")
    };
    const state = element("div");
    state.className = "container-state";
    state.append(element("strong", states[item.state] || item.state));
    const actions = element("div");
    actions.className = "container-actions";
    actions.setAttribute("role", "group");
    actions.setAttribute("aria-label", item.name);
    const busyElsewhere = item.busy && !item.current;
    const notes = [];
    if (item.current) notes.push(pick("Current shell", "Текущий Bash"));
    if (item.repeat) notes.push(pick("Repeat attempt", "Повтор"));
    if (item.foreign) notes.push(pick("Other session", "Другая сессия"));
    if (item.older) notes.push(pick("Different build", "Другая версия"));
    if (busyElsewhere) notes.push(pick("In use by another shell", "Занят другой оболочкой"));
    else if (item.protected && !item.current) notes.push(pick("Delete the repeat first", "Сначала удалите повтор"));
    if (notes.length) state.append(element("small", notes.join(" · ")));

    if (!busyElsewhere && (!item.foreign || inventory.all)) {
      const paused = item.state === "paused";
      if (item.current || (!item.foreign && !item.older && !item.blocked && (paused || item.state === "running"))) {
        actions.append(button("open", item.current ? pick("Back to Bash", "В Bash")
          : paused ? pick("Resume", "Продолжить") : pick("Open", "Открыть"), () => {
          dialog.close();
          openLab(item.slot);
        }, "study-primary"));
      } else if (paused) {
        actions.append(button("unpause", pick("Unpause", "Снять с паузы"), () => send("unpause", item.handle)));
      }
      if (item.state === "running") {
        actions.append(button("pause", pick("Pause", "На паузу"),
          () => item.current ? warn(item) : send("pause", item.handle)));
      }
      if (!item.current && item.legacy) {
        const rename = button("rename", pick("Use bgc-", "Сменить на bgc-"), () => send("rename", item.handle));
        rename.title = pick("Rename to ", "Переименовать в ") + item.name.replace(/^breakfix-/, "bgc-");
        actions.append(rename);
      }
      if (!item.current && !item.protected) {
        actions.append(button("discard", pick("Delete", "Удалить"), () => send("discard", item.handle, item), "container-danger"));
      }
    }
    entry.append(label, state);
    if (actions.childElementCount) entry.append(actions);
    return entry;
  }

  function showList() {
    cancel = null;
    const {items, limit, used, all, others, skipped} = inventory;
    const line = element("div");
    line.className = "containers-summary";
    const meter = element("span");
    meter.setAttribute("aria-hidden", "true");
    for (let i = 0; i < limit; i++) meter.append(element(i < used ? "b" : "i"));
    const count = element("strong", used + "/" + limit);
    count.id = "containers-count";
    const reload = refreshButton();
    line.append(meter, count, element("span", pick("in this session", "в этой сессии")), reload);
    body.replaceChildren(line);
    if (pauseFailed) {
      const error = element("p", pick("Couldn’t pause the active container. Check its state below.",
        "Не удалось приостановить активный контейнер. Проверьте его состояние ниже."));
      error.setAttribute("role", "alert");
      body.append(error);
      pauseFailed = false;
    }
    if (limitReached || used >= limit) {
      const full = used >= limit;
      const hint = element("p", full
        ? pick("To start another lab, delete an unused container in this session. Pausing keeps the slot.",
          "Чтобы начать новое задание, удалите ненужный контейнер этой сессии. Пауза не освобождает место.")
        : pick("A slot is free. Close this window and try starting the lab again.",
          "Место освободилось. Закройте окно и повторите запуск задания."));
      hint.id = "containers-limit";
      hint.dataset.full = full;
      body.append(hint);
    }
    if (items.length) {
      const list = element("ul");
      list.setAttribute("role", "list");
      list.append(...items.map(row));
      body.append(list);
    } else {
      const empty = element("div");
      empty.className = "containers-empty";
      empty.append(element("h3", pick("No containers yet", "Контейнеров пока нет")),
        element("p", pick("Start a lab from the catalogue to create one.", "Выберите и запустите задание в каталоге.")));
      body.append(empty);
    }
    body.append(element("p", pick(
      "Switching labs pauses the previous one. Paused containers keep their files and use memory until Docker shuts down.",
      "При смене задания предыдущая лаборатория встаёт на паузу. До остановки Docker контейнер на паузе хранит файлы и занимает оперативную память.")));
    if (others > 0 && !all) {
      const other = element("small", pick("To manage containers in other sessions, run ",
        "Для управления контейнерами других сессий запустите "));
      other.append(element("code", "./bgc --web --all-sessions"));
      body.append(other);
    }
    if (skipped > 0) body.append(element("small", pick("Unverified containers hidden — ", "Скрыто непроверенных контейнеров — ") + skipped));
    reload.focus();
  }

  dialog.oncancel = event => {
    if (busy || cancel) event.preventDefault();
    if (!busy && cancel) cancel();
  };
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
  send("inventory");
};
