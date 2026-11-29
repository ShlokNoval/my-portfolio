import { compactQuery } from "../shell/mobile.js";
import { element, button, containFocus } from "../shell/ui.js";
export function createWindowManager({
  kernel,
  stage,
  onChange,
  onFocus,
  onMenu,
  escapeTarget,
}) {
  const compact = matchMedia(compactQuery);
  let atHome = false;
  const records = new Map();
  const tiledLayouts = new Map();
  let workspace = 0,
    z = 1;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const bounds = () => ({ w: stage.clientWidth, h: stage.clientHeight });
  function clamp(r) {
    const { w, h } = bounds();
    if (compact.matches) return;
    r.width = Math.max(Math.min(280, w), Math.min(r.width, w));
    r.height = Math.max(Math.min(220, h), Math.min(r.height, h));
    r.x = Math.max(0, Math.min(r.x, w - r.width));
    r.y = Math.max(0, Math.min(r.y, h - r.height));
  }
  function paint(r) {
    if (r.maximized && !compact.matches) {
      const { w, h } = bounds();
      Object.assign(r, { x: 0, y: 0, width: w, height: h });
    }
    clamp(r);
    Object.assign(r.el.style, {
      left: (compact.matches ? 0 : r.x) + "px",
      top: (compact.matches ? 0 : r.y) + "px",
      width: (compact.matches ? bounds().w : r.width) + "px",
      height: (compact.matches ? bounds().h : r.height) + "px",
    });
    r.el.hidden =
      r.workspace !== workspace ||
      r.state === "minimized" ||
      (compact.matches && (atHome || r.pid !== kernel.processes.activePid));
    r.el.dataset.maximized = String(r.maximized);
  }
  const transitions = new Map();
  function cancelTransitions() {
    for (const [r, animation] of transitions) {
      animation.cancel();
      r.el.inert = false;
      paint(r);
    }
    transitions.clear();
  }
  function changeWorkspace(value) {
    const next = ((value % 4) + 4) % 4;
    if (next === workspace) return;
    cancelTransitions();
    const previous = workspace,
      direction = next > previous ? 1 : -1;
    workspace = next;
    const quiet =
      reduced.matches || document.documentElement.dataset.motion === "reduced";
    for (const r of records.values()) {
      paint(r);
      if (
        compact.matches ||
        r.state !== "running" ||
        ![previous, next].includes(r.workspace)
      )
        continue;
      const incoming = r.workspace === next;
      r.el.hidden = false;
      r.el.inert = !incoming;
      const distant = {
        opacity: 0,
        transform: `perspective(1200px) translateX(${(incoming ? 1 : -1) * direction * 80}px) translateZ(-100px) rotateY(${(incoming ? -1 : 1) * direction * 7}deg)`,
      };
      const near = { opacity: 1, transform: "none" };
      const frames = quiet
        ? [{ opacity: incoming ? 0 : 1 }, { opacity: incoming ? 1 : 0 }]
        : incoming
          ? [distant, near]
          : [near, distant];
      const animation = r.el.animate(frames, {
        duration: quiet ? 120 : 320,
        easing: "cubic-bezier(.2,.7,.2,1)",
      });
      transitions.set(r, animation);
      animation.finished
        .catch(() => {})
        .then(() => {
          if (transitions.get(r) !== animation) return;
          transitions.delete(r);
          r.el.inert = false;
          paint(r);
        });
    }
  }
  function announceChange() {
    onChange?.(api.snapshot());
  }
  function animate(r, origin, reverse = false) {
    const target = r.el.getBoundingClientRect();
    const from = origin?.getBoundingClientRect?.();
    const first =
      from &&
      !reduced.matches &&
      document.documentElement.dataset.motion !== "reduced"
        ? {
            opacity: 0,
            transform: `translate(${from.x - target.x}px,${from.y - target.y}px) scale(${Math.max(0.08, from.width / target.width)},${Math.max(0.08, from.height / target.height)})`,
          }
        : { opacity: 0 };
    const frames = [first, { opacity: 1, transform: "none" }];
    if (reverse) frames.reverse();
    return r.el
      .animate(frames, {
        duration: 200,
        easing: "cubic-bezier(.2,.7,.2,1)",
        fill: "none",
      })
      .finished.catch(() => {});
  }
  function focus(r, updateURL = true) {
    if (!r) return;
    atHome = false;
    changeWorkspace(r.workspace);
    r.state = "running";
    kernel.processes.focus(r.pid);
    for (const item of records.values()) {
      if (!transitions.has(item)) paint(item);
      item.el.dataset.active = String(item === r);
    }
    r.el.style.zIndex = String(++z);
    onFocus?.(r, updateURL);
    r.el.focus({ preventScroll: true });
    announceChange();
  }
  function pointer(r, event, direction) {
    if (
      compact.matches ||
      event.button !== 0 ||
      event.target.closest("button,a,input,textarea")
    )
      return;
    event.preventDefault();
    focus(r);
    if (r.maximized) {
      api.maximize(r.pid);
    }
    const start = {
      x: event.clientX,
      y: event.clientY,
      left: r.x,
      top: r.y,
      width: r.width,
      height: r.height,
    };
    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    function move(e) {
      const dx = e.clientX - start.x,
        dy = e.clientY - start.y;
      if (direction === "move") {
        r.x = start.left + dx;
        r.y = start.top + dy;
      } else {
        if (direction.includes("e")) r.width = start.width + dx;
        if (direction.includes("s")) r.height = start.height + dy;
        if (direction.includes("w")) {
          r.width = start.width - dx;
          r.x = start.left + dx;
        }
        if (direction.includes("n")) {
          r.height = start.height - dy;
          r.y = start.top + dy;
        }
      }
      paint(r);
    }
    function end(e) {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", cancel);
      if (direction === "move") {
        const box = stage.getBoundingClientRect(),
          x = e.clientX - box.left,
          y = e.clientY - box.top;
        if (x < 24)
          api.snap(
            r.pid,
            y < box.height * 0.25
              ? "top-left"
              : y > box.height * 0.75
                ? "bottom-left"
                : "left",
          );
        else if (x > box.width - 24)
          api.snap(
            r.pid,
            y < box.height * 0.25
              ? "top-right"
              : y > box.height * 0.75
                ? "bottom-right"
                : "right",
          );
        else if (y < 16) api.maximize(r.pid);
      }
      announceChange();
    }
    function cancel() {
      handle.removeEventListener("pointermove", move);
      handle.removeEventListener("pointerup", end);
      handle.removeEventListener("pointercancel", cancel);
      announceChange();
    }
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", end);
    handle.addEventListener("pointercancel", cancel);
  }
  const api = {
    get atHome() {
      return atHome;
    },
    home() {
      atHome = true;
      cancelTransitions();
      for (const r of records.values()) paint(r);
      onFocus?.(null, true);
      announceChange();
      escapeTarget?.focus();
    },
    get workspace() {
      return workspace;
    },
    get active() {
      return records.get(kernel.processes.activePid);
    },
    records() {
      return [...records.values()];
    },
    open({ path, title, app, render, geometry, origin, updateURL = true }) {
      const existing = [...records.values()].find((r) => r.path === path);
      if (existing) {
        focus(existing, updateURL);
        return existing;
      }
      const process = kernel.processes.open({
        path,
        title,
        app,
        workspace: geometry?.workspace ?? workspace,
      });
      const { w, h } = bounds();
      const offset = (records.size % 5) * 28;
      const r = {
        ...process,
        x: 32 + offset,
        y: 28 + offset,
        width: compact.matches ? 720 : Math.min(720, w - 64),
        height: compact.matches ? 580 : Math.min(580, h - 56),
        maximized: false,
        origin,
        ...geometry,
      };
      r.pid = process.pid;
      r.path = path;
      r.title = title;
      r.el = element("section", "os-window");
      r.el.tabIndex = -1;
      r.el.setAttribute("role", "dialog");
      r.el.setAttribute("aria-label", title);
      r.el.dataset.path = path;
      const header = element("header", "os-window-header");
      const label = element("span", "os-window-title", title);
      label.title = title;
      header.append(
        label,
        button("Window actions", (e) => onMenu?.(r, e), "settings"),
        button("Minimize", () => api.minimize(r.pid), "minimize"),
        button("Maximize or restore", () => api.maximize(r.pid), "maximize"),
        button("Close", () => api.close(r.pid), "close"),
      );
      for (const b of header.querySelectorAll("button")) {
        const label = {
          "Window actions": "Actions",
          "Maximize or restore": "Expand",
          Minimize: "Minimize",
          Close: "Close",
        }[b.getAttribute("aria-label")];
        if (label) b.append(element("span", "window-control-label", label));
      }
      header.addEventListener("pointerdown", (e) => pointer(r, e, "move"));
      header.addEventListener("dblclick", (e) => {
        if (!e.target.closest("button")) api.maximize(r.pid);
      });
      r.body = element("div", "os-window-body");
      r.el.append(header, r.body);
      stage.append(r.el);
      records.set(r.pid, r);
      for (const dir of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) {
        const handle = element("div", "os-resize " + dir);
        handle.setAttribute("aria-hidden", "true");
        handle.addEventListener("pointerdown", (e) => pointer(r, e, dir));
        r.el.append(handle);
      }
      r.el.addEventListener("pointerdown", () => {
        if (kernel.processes.activePid !== r.pid) focus(r);
      });
      r.el.addEventListener("contextmenu", (e) => {
        if (e.target.closest("input,textarea,a")) return;
        e.preventDefault();
        onMenu?.(r, e);
      });
      r.el.addEventListener("keydown", (e) => {
        containFocus(e, r.el, escapeTarget);
        if (
          e.altKey &&
          e.shiftKey &&
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
        ) {
          e.preventDefault();
          r.maximized = false;
          if (e.ctrlKey) {
            r.width +=
              e.key === "ArrowRight" ? 20 : e.key === "ArrowLeft" ? -20 : 0;
            r.height +=
              e.key === "ArrowDown" ? 20 : e.key === "ArrowUp" ? -20 : 0;
          } else {
            r.x +=
              e.key === "ArrowRight" ? 20 : e.key === "ArrowLeft" ? -20 : 0;
            r.y += e.key === "ArrowDown" ? 20 : e.key === "ArrowUp" ? -20 : 0;
          }
          paint(r);
          announceChange();
        }
      });
      try {
        r.cleanup = render(r.body, r) ?? (() => {});
      } catch (error) {
        r.cleanup?.();
        r.body.replaceChildren(
          element(
            "p",
            "",
            "This view could not open. Your content is available in Classic view.",
          ),
        );
        r.body.append(
          button("Classic view", () =>
            kernel.actions.run("mode", { value: "classic" }),
          ),
        );
      }
      paint(r);
      focus(r, updateURL);
      animate(r, origin);
      return r;
    },
    focus(pid, updateURL = true) {
      focus(records.get(pid), updateURL);
    },
    close(pid, { immediate = false, silent = false } = {}) {
      const r = records.get(pid);
      if (!r) return;
      r.cleanup?.();
      records.delete(pid);
      kernel.processes.kill(pid);
      if (immediate) r.el.remove();
      else {
        r.el.inert = true;
        animate(r, r.origin, true).then(() => r.el.remove());
      }
      const next = [...records.values()]
        .reverse()
        .find((i) => i.workspace === workspace && i.state === "running");
      if (next && !silent) focus(next);
      else if (!silent) {
        escapeTarget?.focus();
        onFocus?.(null, true);
      }
      announceChange();
    },
    minimize(pid) {
      const r = records.get(pid);
      if (!r) return;
      if (compact.matches) atHome = true;
      r.state = "minimized";
      kernel.processes.minimize(pid);
      animate(r, r.origin, true).then(() => paint(r));
      escapeTarget?.focus();
      onFocus?.(null, true);
      announceChange();
    },
    maximize(pid) {
      const r = records.get(pid);
      if (!r) return;
      if (!r.maximized) {
        r.beforeMax = { x: r.x, y: r.y, width: r.width, height: r.height };
        r.maximized = true;
      } else {
        r.maximized = false;
        Object.assign(
          r,
          r.beforeMax ?? { x: 20, y: 20, width: 600, height: 450 },
        );
      }
      paint(r);
      announceChange();
    },
    snap(pid, position) {
      const r = records.get(pid);
      if (!r) return;
      const { w, h } = bounds();
      r.maximized = false;
      const right = position.includes("right"),
        bottom = position.includes("bottom"),
        quarter = position.includes("-");
      Object.assign(r, {
        x: right ? w / 2 : 0,
        y: bottom ? h / 2 : 0,
        width: w / 2,
        height: quarter ? h / 2 : h,
      });
      paint(r);
      announceChange();
    },
    tile() {
      const list = [...records.values()].filter(
        (r) => r.workspace === workspace && r.state === "running",
      );
      const previous = tiledLayouts.get(workspace);
      if (
        previous &&
        list.length === previous.length &&
        list.every((r) => previous.some((p) => p.pid === r.pid))
      ) {
        for (const saved of previous) {
          const r = records.get(saved.pid);
          Object.assign(r, saved);
          paint(r);
        }
        tiledLayouts.delete(workspace);
        announceChange();
        return;
      }
      tiledLayouts.set(
        workspace,
        list.map(({ pid, x, y, width, height, maximized }) => ({
          pid,
          x,
          y,
          width,
          height,
          maximized,
        })),
      );
      const { w, h } = bounds();
      const cols = list.length > 1 ? 2 : 1,
        rows = Math.ceil(list.length / cols);
      list.forEach((r, i) => {
        r.maximized = false;
        Object.assign(r, {
          x: ((i % cols) * w) / cols,
          y: (Math.floor(i / cols) * h) / rows,
          width: w / cols,
          height: h / rows,
        });
        paint(r);
      });
      announceChange();
    },
    switchWorkspace(value) {
      changeWorkspace(value);
      for (const r of records.values()) if (!transitions.has(r)) paint(r);
      onFocus?.(null, true);
      announceChange();
      escapeTarget?.focus();
    },
    move(pid, value) {
      const r = records.get(pid);
      if (!r) return;
      kernel.processes.move(pid, value);
      r.workspace = value;
      paint(r);
      announceChange();
    },
    snapshot() {
      return [...records.values()].map(
        ({
          path,
          x,
          y,
          width,
          height,
          workspace,
          state,
          maximized,
          beforeMax,
        }) => ({
          path,
          x,
          y,
          width,
          height,
          workspace,
          state,
          maximized,
          beforeMax,
        }),
      );
    },
    destroy() {
      cancelTransitions();
      for (const r of [...records.values()]) {
        r.cleanup?.();
        r.el.remove();
        kernel.processes.kill(r.pid);
      }
      records.clear();
      observer.disconnect();
    },
  };
  const observer = new ResizeObserver(() => {
    for (const r of records.values()) paint(r);
    announceChange();
  });
  observer.observe(stage);
  return Object.freeze(api);
}
