"use strict";

// Only the interactive loopback server includes this script.
window.createTerminal = function createTerminal(token, disconnect) {
  const panel = $("#console");
  const viewport = $("#terminal");
  const status = $("#shell-status");
  const encoder = new TextEncoder();
  const fit = new FitAddon.FitAddon();
  const term = new Terminal({
    fontFamily: 'Menlo, "SFMono-Regular", Consolas, monospace',
    fontSize: 15, lineHeight: 1.34, scrollback: 3000, cursorStyle: "block",
    cursorBlink: !matchMedia("(prefers-reduced-motion: reduce)").matches,
    minimumContrastRatio: 4.5, disableStdin: true, screenReaderMode: true,
    linkHandler: {activate() {}},
    theme: {
      background: "#171729", foreground: "#fff2d6", cursor: "#7be4bf", cursorAccent: "#171729",
      selectionBackground: "#416560", selectionForeground: "#ffffff",
      cyan: "#85dadd", brightCyan: "#85dadd", green: "#7be4bf", brightGreen: "#7be4bf",
      yellow: "#ffba81", brightYellow: "#ffba81", red: "#ff998f", brightRed: "#ff998f"
    }
  });
  term.loadAddon(fit);
  let ws, ready = false, mounted = false, pendingFit, savedFocus;
  document.body.classList.add("workspace");
  panel.hidden = false;
  $(".shell-hints").append($("#hint"));
  $(".probe-group").hidden = true;
  const rail = element("div");
  rail.className = "rail";
  $("main").append(rail);
  rail.append($(".report"), $("#feed"));
  // Keep the debrief reachable above the scrollable list of successful probes.
  $("#check-help").after($("#review"));
  window.addEventListener("languagechange", () => {
    if ($("#review").open) $("#review").scrollIntoView({block: "nearest"});
  });
  $("#review").ontoggle = () => {
    if ($("#review").open) $("#review").scrollIntoView({block: "nearest"});
  };
  const jump = caption("button", "Terminal");
  jump.onclick = () => { panel.scrollIntoView({block: "nearest"}); term.focus(); };
  $(".jumps").prepend(jump);

  function enabled(value) {
    ready = value;
    term.options.disableStdin = !value;
    if ($("#step-command")) $("#step-command").disabled = !value;
    for (const button of panel.querySelectorAll("button:not(#hint, #expand)")) button.disabled = !value;
  }
  enabled(false);

  function resize() {
    if (!mounted || !viewport.clientWidth || !viewport.clientHeight) return;
    const size = fit.proposeDimensions();
    if (size && Number.isFinite(size.cols) && Number.isFinite(size.rows)) {
      term.resize(Math.max(2, Math.min(500, size.cols)), Math.max(2, Math.min(200, size.rows)));
    }
  }
  const dimensions = () => ({cols: term.cols, rows: term.rows});
  const sizeLabel = () => { status.textContent = term.cols + " × " + term.rows; };
  const changes = new ResizeObserver(() => {
    cancelAnimationFrame(pendingFit);
    pendingFit = requestAnimationFrame(resize);
  });
  term.onResize(() => {
    if (ready && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(dimensions()));
      sizeLabel();
    }
  });

  // Only lesson position and a one-way assistance flag leave the page as metadata.
  let progress;
  function notify() {
    if (ready && progress && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({step:progress.step, assisted:progress.help}));
    }
  }
  window.breakfixPractice = {
    read(data) {
      if (!data.practice) return;
      if (!progress) progress = {...data.practice};
      else Object.assign(progress, data.practice, {step:progress.step, help:progress.help || data.practice.help});
    },
    step(id) { return progress?.case === id ? progress.step : 0; },
    saveStep(id, index) {
      if (progress?.case === id && progress.step !== index) {
        progress.step = index;
        notify();
      }
    },
    assisted(id) {
      if (progress?.case === id && !progress.help && !progress.passed) {
        progress.help = true;
        notify();
      }
    }
  };

  function send(bytes) {
    if (!ready || ws?.readyState !== WebSocket.OPEN) return;
    if (bytes.length > 65536 || ws.bufferedAmount + bytes.length > 131072) {
      label(status, "Input too large. Paste a smaller block.");
      return;
    }
    for (let from = 0; from < bytes.length; from += 8192) ws.send(bytes.subarray(from, from + 8192));
  }
  term.onData(data => send(encoder.encode(data)));
  term.onBinary(data => send(Uint8Array.from(data, c => c.charCodeAt(0))));
  term.attachCustomKeyEventHandler(event => {
    if (event.key === "Escape" && event.type === "keydown" && panel.classList.contains("wide")) {
      expand(false);
      return false;
    }
    if (event.key === "Tab" && event.shiftKey) {
      if (event.type === "keydown") {
        event.preventDefault();
        $("#expand").focus();
      }
      return false;
    }
    return true;
  });

  function expand(value) {
    panel.classList.toggle("wide", value);
    $("#expand").setAttribute("aria-pressed", String(value));
    const action = value ? "Restore terminal size" : "Expand terminal";
    label("#expand", action, "title");
    label("#expand", action, "aria-label");
    if (value) savedFocus = document.activeElement;
    for (const node of document.querySelectorAll("header, main > :not(#bench, #console), #walkthrough, .skip")) node.inert = value;
    resize();
    if (!value && savedFocus) savedFocus.focus({preventScroll: true});
    else term.focus();
  }
  $("#expand").onclick = () => expand(!panel.classList.contains("wide"));
  $("#clear").onclick = () => { term.clear(); term.focus(); };
  $("#interrupt").onclick = () => { send(new Uint8Array([3])); term.focus(); };
  let lastInsert = "", insertedAt = 0;
  function insert(text) {
    if (!ready) return;
    if (lastInsert === text && performance.now() - insertedAt < 400) return;
    lastInsert = text;
    insertedAt = performance.now();
    term.paste(text);
    panel.scrollIntoView({block: "nearest"});
    term.focus();
  }
  for (const button of panel.querySelectorAll("#insert-probe, [data-insert]")) {
    button.onclick = () => {
      // Only prefill. Never submit the edit or run a command on a click.
      insert(button.dataset.insert || $("#probe").textContent);
    };
  }
  const keys = {tab:"\t", up:"\x1b[A", down:"\x1b[B", enter:"\r"};
  for (const button of panel.querySelectorAll("[data-keycode]")) {
    button.onclick = () => { send(encoder.encode(keys[button.dataset.keycode])); term.focus(); };
  }

  function stop() {
    if (panel.classList.contains("wide")) expand(false);
    enabled(false);
    label(status, "Disconnected");
    const current = ws;
    ws = null;
    if (!current || current.readyState === WebSocket.CLOSED) return;
    // The bridge releases its PTY owner as it replies to this socket's close.
    // A broken connection must not block switching indefinitely.
    return new Promise(resolve => {
      const timeout = setTimeout(resolve, 1000);
      current.onclose = () => { clearTimeout(timeout); resolve(); };
      current.close();
    });
  }
  function connect() {
    if (ws) return;
    if (!mounted) {
      term.open(viewport);
      mounted = true;
      label(term.textarea, "Lab terminal. Shift Tab moves to the toolbar.", "aria-label");
      changes.observe(viewport);
    }
    resize();
    label(status, "Connecting…");
    const channel = new WebSocket("ws://" + location.host + "/terminal");
    ws = channel;
    channel.binaryType = "arraybuffer";
    channel.onopen = () => {
      if (channel === ws) channel.send(JSON.stringify({token, flow:true, ...dimensions()}));
    };
    channel.onmessage = event => {
      if (ws !== channel) return;
      if (typeof event.data === "string") {
        if (event.data !== "ready") return disconnect(event.data);
        term.reset();
        enabled(true);
        notify();
        sizeLabel();
        if (!matchMedia("(pointer: coarse)").matches) term.focus();
      } else {
        const bytes = new Uint8Array(event.data);
        term.write(bytes, () => {
          if (ws === channel && channel.readyState === WebSocket.OPEN) {
            channel.send(JSON.stringify({ack:bytes.length}));
          }
        });
      }
    };
    channel.onclose = () => { if (ws === channel) disconnect(); };
  }
  return {connect, stop, insert};
};
