import { navigation, plainName } from "../kernel/presentation.js";
import { createMobileShell } from "./mobile.js";
import { createScene } from "../scene/controller.js";
import { programs, loadApp, handlerFor } from "../apps/catalog.js";
import { element, button, icon, containFocus, focusable } from "./ui.js";
import { createWindowManager } from "../windows/manager.js";
export function createShell(kernel, { leaveClassic, preferences }) {
  const { vfs, content, actions, processes } = kernel;
  let root,
    stage,
    manager,
    launcher,
    workspaceButton,
    activeLabel,
    clock,
    rail,
    menu,
    saveTimer,
    clockTimer,
    noticeTimer;
  let disposed = false,
    restoring = true,
    session = "guest";
  const cleanups = [],
    shortcuts = new Map(),
    railButtons = new Map();
  const sourceNodes = new Map();
  let dialog = null;
  let scene = null;
  let mobile = null;
  const prefs = () => preferences.read();
  const persist = () => {
    if (restoring || disposed) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(
      () =>
        preferences.write({
          ...prefs(),
          session,
          workspace: manager.workspace,
          windows: manager.snapshot(),
          icons: [...shortcuts].map(([path, b]) => ({
            path,
            x: parseFloat(b.style.left),
            y: parseFloat(b.style.top),
          })),
        }),
      150,
    );
  };
  function notify(text) {
    root.querySelector(".os-notice")?.remove();
    const n = element("div", "os-notice", text);
    n.setAttribute("role", "status");
    root.append(n);
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => n.remove(), 4500);
  }
  function writeURL(record, replace = false) {
    if (restoring || disposed) return;
    const params = new URLSearchParams({
      workspace: String(manager.workspace),
    });
    if (record) params.set("file", record.path);
    const hash = "#os?" + params;
    if (location.hash === hash) return;
    history[replace ? "replaceState" : "pushState"](null, "", hash);
  }
  function refresh() {
    if (!manager) return;
    scene?.update();
    mobile?.update();
    workspaceButton.textContent = `Desktop ${manager.workspace + 1} / 4`;
    workspaceButton.setAttribute(
      "aria-label",
      `Workspace ${manager.workspace + 1} of 4. Switch workspace`,
    );
    for (const [path, b] of railButtons)
      b.dataset.running = String(
        manager
          .records()
          .some(
            (r) =>
              r.path === path ||
              (path !== "~" && r.path.startsWith(path + "/")),
          ),
      );
    for (const [path, b] of railButtons) {
      const active = manager.active;
      const selected =
        active?.workspace === manager.workspace &&
        (active.path === path || active.path.startsWith(path + "/"));
      b.dataset.selected = String(!!selected);
      if (selected) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
    persist();
  }
  function closeMenu() {
    menu?.remove();
    menu = null;
  }
  function context(items, event) {
    closeMenu();
    menu = element("div", "os-context");
    menu.setAttribute("role", "menu");
    for (const [label, run] of items) {
      const b = button(label, () => {
        closeMenu();
        run();
      });
      b.setAttribute("role", "menuitem");
      menu.append(b);
    }
    root.append(menu);
    const rect = event?.currentTarget?.getBoundingClientRect?.();
    let x = event?.clientX || rect?.left || 12,
      y = event?.clientY || rect?.bottom || 56;
    menu.style.left = Math.max(0, Math.min(x, innerWidth - 250)) + "px";
    menu.style.top =
      Math.max(0, Math.min(y, innerHeight - menu.offsetHeight - 8)) + "px";
    menu.firstChild?.focus();
    menu.addEventListener("keydown", (e) => {
      const list = focusable(menu),
        index = list.indexOf(document.activeElement);
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        list[
          (index + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length
        ].focus();
      }
      if (e.key === "Escape") {
        closeMenu();
        launcher.focus();
      }
    });
  }
  function modal(title, className = "") {
    if (dialog) {
      dialog.close();
      dialog.remove();
    }
    const previous = document.activeElement;
    dialog = element("dialog", "os-dialog " + className);
    dialog.setAttribute("aria-label", title);
    const head = element("div", "dialog-top");
    head.append(
      element("h2", "", title),
      button("Close dialog", () => dialog?.close(), "close"),
    );
    dialog.append(head);
    const box = element("div", "dialog-content");
    dialog.append(box);
    const footer = element("div", "dialog-classic");
    footer.append(
      button("Resume", () => actions.run("download")),
      button("Contact", () => {
        dialog?.close();
        restoring = false;
        open("~/contact");
      }),
      button("Classic view", () => actions.run("mode", { value: "classic" })),
    );
    dialog.append(footer);
    root.append(dialog);
    const current = dialog;
    current.addEventListener("close", () => {
      current.remove();
      if (dialog === current) dialog = null;
      queueMicrotask(() => {
        if (previous?.isConnected && !previous.closest("[hidden],[inert]"))
          previous.focus();
        else if (!disposed) launcher.focus();
      });
    });
    current.addEventListener("keydown", (e) =>
      containFocus(e, current, launcher),
    );
    current.showModal();
    return { dialog: current, box };
  }
  function synthetic(path) {
    return programs.find((program) => program.path === path) ?? null;
  }
  function open(path, options = {}) {
    if (path === "~") path = "~/home";
    if (path === "@files/projects") path = "~/projects";
    const file = vfs.get(path) ?? synthetic(path);
    if (!file) {
      notify("File not found");
      return null;
    }
    const existing = manager.records().find((r) => r.path === path);
    if (existing) {
      manager.focus(existing.pid, options.updateURL !== false);
      existing.pendingOptions = options;
      existing.activate?.(options);
      return existing;
    }
    // Two full readers cannot own nested source nodes at once. Restore the earlier reader first.
    if (file.node && file.type !== "pdf")
      for (const [pid, node] of sourceNodes) {
        const otherPath = manager.records().find((r) => r.pid === pid)?.path;
        if (
          node.contains(file.node) ||
          file.node.contains(node) ||
          (otherPath &&
            (path.startsWith(otherPath + "/") ||
              otherPath.startsWith(path + "/")))
        ) {
          manager.close(pid, { immediate: true, silent: true });
        }
      }
    const origin = options.origin ?? railButtons.get(path) ?? launcher;
    const record = manager.open({
      path,
      title: plainName(file),
      app: handlerFor(file),
      origin,
      geometry: options.geometry,
      updateURL: options.updateURL !== false,
      render(body, r) {
        let closed = false,
          failed = false;
        const disposers = [];
        if (file.node && file.type !== "pdf") sourceNodes.set(r.pid, file.node);
        body.dataset.appState = "loading";
        body.append(element("p", "app-note", "Opening app..."));
        const disposeResources = () => {
          for (const fn of disposers.splice(0).reverse()) {
            try {
              fn();
            } catch {}
          }
          sourceNodes.delete(r.pid);
        };
        const fail = () => {
          if (closed || failed) return;
          failed = true;
          disposeResources();
          body.replaceChildren();
          body.dataset.appState = "error";
          body.append(
            element(
              "p",
              "",
              "This app could not open. Your content is available in Classic view.",
            ),
            button("Retry app", () => {
              manager.close(r.pid, { immediate: true, silent: true });
              open(path, { ...options, retry: Date.now() });
            }),
            button("Classic view", () =>
              actions.run("mode", { value: "classic" }),
            ),
          );
        };
        const ctx = {
          kernel,
          file,
          body,
          record: r,
          manager,
          options,
          notify,
          preferences: () => preferences.read(),
          cleanup(fn) {
            if (closed) fn();
            else disposers.push(fn);
          },
          mount(node, target) {
            const restore = content.mount(node, target);
            disposers.push(restore);
          },
          activate(fn) {
            r.activate = fn;
            if (r.pendingOptions) fn(r.pendingOptions);
          },
          guard(fn) {
            return (...args) => {
              if (closed) return;
              try {
                const value = fn(...args);
                if (value?.catch)
                  value.catch((e) => notify(e.message || "Action unavailable"));
                return value;
              } catch (e) {
                notify(e.message || "Action unavailable");
              }
            };
          },
          context,
          modal(title) {
            const result = modal(title);
            disposers.push(() => {
              if (result.dialog.isConnected) result.dialog.close();
            });
            return result;
          },
        };
        loadApp(file, options.retry)
          .then((app) => {
            if (closed) return;
            body.replaceChildren();
            app.mount(ctx);
            body.dataset.appState = "ready";
          })
          .catch(fail);
        return () => {
          closed = true;
          disposeResources();
        };
      },
    });
    return record;
  }
  function showPalette() {
    const { box } = modal("Open anything", "palette");
    const input = element("input");
    input.type = "search";
    input.placeholder = "Search everything";
    input.setAttribute("aria-label", "Search everything");
    const results = element("div", "os-search-results");
    results.setAttribute("aria-label", "Search results");
    box.append(input, results);
    let selected = 0;
    const base = [
      ...appLinks.map(([path, label]) => ({
        label,
        run: () => actions.run("open", { path }),
      })),
      { label: "System Monitor", run: () => open("@monitor") },
      ...vfs
        .all()
        .filter((f) =>
          [
            "project",
            "skill",
            "skill-category",
            "experience",
            "award",
            "leadership",
            "education",
          ].includes(f.type),
        )
        .map((f) => ({
          label: f.name,
          run: () => actions.run("open", { path: f.path }),
        })),
      ...actions
        .list()
        .filter(
          (a) =>
            !["open", "search", "mode", "process", "motion", "sound"].includes(
              a.id,
            ),
        )
        .map((a) => ({ label: a.label, run: () => actions.run(a.id) })),
    ];
    const score = (text, q) => {
      text = text.toLowerCase();
      q = q.toLowerCase();
      if (text.includes(q)) return text.indexOf(q);
      let at = 0,
        total = 0;
      for (const c of q) {
        const i = text.indexOf(c, at);
        if (i < 0) return Infinity;
        total += i - at;
        at = i + 1;
      }
      return 100 + total;
    };
    function render() {
      const q = input.value.trim();
      results.replaceChildren();
      const matches = base
        .map((item) => ({ ...item, score: score(item.label, q) }))
        .filter((i) => Number.isFinite(i.score))
        .sort((a, b) => a.score - b.score)
        .slice(0, 18);
      selected = 0;
      if (!matches.length) {
        results.append(element("p", "", "No matching results."));
        return;
      }
      matches.forEach((item) => {
        const b = button(item.label, () => {
          dialog?.close();
          Promise.resolve()
            .then(item.run)
            .catch((e) => notify(e.message));
        });
        results.append(b);
      });
      select();
    }
    function select() {
      [...results.querySelectorAll("button")].forEach(
        (b, i) => (b.dataset.selected = String(i === selected)),
      );
    }
    input.addEventListener("input", render);
    input.addEventListener("keydown", (e) => {
      const list = [...results.querySelectorAll("button")];
      if (["ArrowDown", "ArrowUp"].includes(e.key) && list.length) {
        e.preventDefault();
        selected =
          (selected + (e.key === "ArrowDown" ? 1 : list.length - 1)) %
          list.length;
        select();
        list[selected].scrollIntoView({ block: "nearest" });
      }
      if (e.key === "Enter") {
        e.preventDefault();
        list[selected]?.click();
      }
    });
    render();
    input.focus();
  }
  function showTasks() {
    const { box, dialog: overview } = modal("Open windows", "os-overview");
    const restore = [];
    let restored = false;
    const restoreWindows = () => {
      if (restored) return;
      restored = true;
      restore.forEach((fn) => fn());
    };
    overview.addEventListener("close", restoreWindows, { once: true });
    cleanups.push(restoreWindows);
    const list = element("ul", "os-task-list");
    box.append(list);
    for (const r of manager.records()) {
      const li = element("li");
      const preview = element("div", "os-window-preview");
      preview.setAttribute("aria-hidden", "true");
      const original = {
        parent: r.el.parentNode,
        next: r.el.nextSibling,
        style: r.el.style.cssText,
        hidden: r.el.hidden,
        inert: r.el.inert,
      };
      restore.push(() => {
        if (!manager.records().includes(r)) return;
        original.parent.insertBefore(
          r.el,
          original.next?.parentNode === original.parent ? original.next : null,
        );
        r.el.style.cssText = original.style;
        r.el.hidden = original.hidden;
        r.el.inert = original.inert;
      });
      const previewWidth = parseFloat(r.el.style.width) || r.width;
      const previewHeight = parseFloat(r.el.style.height) || r.height;
      r.el.inert = true;
      r.el.hidden = false;
      preview.append(r.el);
      li.append(preview);
      requestAnimationFrame(() => {
        if (restored) return;
        const scale = Math.min(
          preview.clientWidth / previewWidth,
          180 / previewHeight,
        );
        Object.assign(r.el.style, {
          left: "0",
          top: "0",
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          pointerEvents: "none",
        });
      });
      li.append(
        button(`${r.title} · ${r.state} · desktop ${r.workspace + 1}`, () => {
          restoreWindows();
          dialog?.close();
          manager.focus(r.pid);
        }),
        button(
          "End process",
          () => {
            restoreWindows();
            dialog?.close();
            manager.close(r.pid);
            li.remove();
          },
          "close",
        ),
      );
      list.append(li);
    }
    if (!list.children.length)
      list.append(element("p", "", "No running windows."));
  }
  function windowMenu(r, e) {
    context(
      [
        ["Focus", () => manager.focus(r.pid)],
        ["Minimize", () => manager.minimize(r.pid)],
        ["Maximize / restore", () => manager.maximize(r.pid)],
        ...[
          "left",
          "right",
          "top-left",
          "top-right",
          "bottom-left",
          "bottom-right",
        ].map((position) => [
          "Snap " + position,
          () => manager.snap(r.pid, position),
        ]),
        [
          "Move to next desktop",
          () => manager.move(r.pid, (r.workspace + 1) % 4),
        ],
        ["Close", () => manager.close(r.pid)],
      ],
      e,
    );
  }
  function help() {
    const { box } = modal("Keyboard shortcuts");
    const dl = element("dl");
    for (const [key, label] of [
      ["Ctrl / Cmd + K", "Open launcher"],
      ["Ctrl + Alt + Left / Right", "Switch desktop"],
      ["Ctrl + Alt + O", "Show open windows"],
      ["Ctrl + Alt + T", "Arrange windows"],
      ["F6", "Leave window focus for the shell"],
      ["Alt + Shift + arrows", "Move focused window or desktop shortcut"],
      ["Ctrl + Alt + Shift + arrows", "Resize focused window"],
      ["Escape", "Close dialog or menu"],
    ]) {
      dl.append(element("dt", "", key), element("dd", "", label));
    }
    box.append(dl);
  }
  function systemMenu(e) {
    context(
      [
        ["Search", showPalette],
        ["Open windows", showTasks],
        ["System Monitor", () => open("@monitor")],
        ["Arrange windows", () => manager.tile()],
        ["Switch session", showSessions],
        ["Settings", () => actions.run("open", { path: "@settings" })],
        ["Switch theme", () => actions.run("theme")],
        ["Keyboard shortcuts", help],
        ["Classic view", () => actions.run("mode", { value: "classic" })],
      ],
      e,
    );
  }
  function showWorkspaces(e) {
    context(
      [0, 1, 2, 3].map((i) => [
        `Desktop ${i + 1}`,
        () => manager.switchWorkspace(i),
      ]),
      e,
    );
  }
  function selectSession(value) {
    session = value;
    dialog?.close();
    restoring = true;
    for (const r of manager.records())
      manager.close(r.pid, { immediate: true });
    manager.switchWorkspace(0);
    root.querySelector(".os-hint")?.remove();
    const home = open("~/home", {
      geometry: {
        x: 16,
        y: 16,
        width: Math.min(900, stage.clientWidth - 32),
        height: stage.clientHeight - 32,
      },
    });
    if (value === "recruiter") open("~/documents/resume.pdf");
    if (value === "developer") open("@terminal");
    if (value !== "guest") manager.tile();
    manager.focus(home.pid);
    preferences.write({ ...prefs(), session: value, visited: true });
    restoring = false;
    persist();
    writeURL(manager.active, true);
  }
  function showSessions() {
    const { box } = modal("Choose a session");
    box.append(
      element(
        "p",
        "",
        "A starting layout. Every session can reach everything.",
      ),
    );
    const options = element("div", "os-session-options");
    box.append(options);
    for (const [id, title, desc] of [
      ["recruiter", "Recruiter", "Home + Resume"],
      ["developer", "Developer", "Home + Terminal"],
      ["guest", "Guest", "Home"],
    ]) {
      const b = button(title, () => selectSession(id));
      b.append(element("small", "", desc));
      options.append(b);
    }
    box.append(button("Continue", () => selectSession(session)));
    dialog.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.target.closest(".os-session-options")) {
        e.preventDefault();
        selectSession(session);
      }
    });
  }
  function boot(done) {
    const { box, dialog: bootDialog } = modal("ShlokOS");
    const info = [
      `Viewport  ${innerWidth} × ${innerHeight}`,
      `Language  ${navigator.language}`,
      `Display   ${devicePixelRatio} DPR`,
      `Scheme    ${matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"}`,
      `Motion    ${matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "standard"}`,
      `Network   ${navigator.connection?.effectiveType ?? "unavailable"}`,
      `WebGL     not initialized`,
    ];
    box.append(
      element("pre", "os-boot-log", info.join("\n")),
      element("div", "os-boot-progress"),
      element("p", "", "Press any key or click to continue."),
    );
    let ended = false;
    bootDialog.addEventListener(
      "click",
      (e) => {
        if (e.target.closest('.dialog-classic button[aria-label="Contact"]'))
          done = () => {};
      },
      { capture: true },
    );
    function finish() {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      bootDialog.removeEventListener("pointerdown", skip);
      bootDialog.removeEventListener("keydown", skip);
      bootDialog.removeEventListener("close", finish);
      bootDialog.close();
      try {
        sessionStorage.setItem("shlokos:boot", "seen");
      } catch {}
      if (!disposed) done();
    }
    function skip(e) {
      if (e.target.closest(".dialog-classic")) return;
      e.preventDefault();
      e.stopPropagation();
      finish();
    }
    const timer = setTimeout(finish, 2000);
    bootDialog.addEventListener("pointerdown", skip);
    bootDialog.addEventListener("keydown", skip);
    bootDialog.addEventListener("close", finish);
    cleanups.push(() => {
      ended = true;
      clearTimeout(timer);
    });
  }
  function addShortcut(path, title, glyph, x, y) {
    const b = button(title, () => {}, glyph);
    b.classList.add("os-shortcut");
    b.append(element("span", "", title));
    b.style.left = x + "px";
    b.style.top = y + "px";
    shortcuts.set(path, b);
    root.querySelector(".os-desktop").append(b);
    let moved = false;
    b.addEventListener("click", () => {
      if (!moved) actions.run("open", { path });
    });
    b.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      moved = false;
      const start = {
        x: e.clientX,
        y: e.clientY,
        left: parseFloat(b.style.left),
        top: parseFloat(b.style.top),
      };
      b.setPointerCapture(e.pointerId);
      function move(event) {
        const dx = event.clientX - start.x,
          dy = event.clientY - start.y;
        if (Math.abs(dx) + Math.abs(dy) > 6) moved = true;
        if (moved) {
          b.style.left =
            Math.max(
              0,
              Math.min(
                stage.clientWidth - 100,
                Math.round((start.left + dx) / 20) * 20,
              ),
            ) + "px";
          b.style.top =
            Math.max(
              0,
              Math.min(
                stage.clientHeight - 100,
                Math.round((start.top + dy) / 20) * 20,
              ),
            ) + "px";
        }
      }
      function end() {
        b.removeEventListener("pointermove", move);
        b.removeEventListener("pointerup", end);
        b.removeEventListener("pointercancel", end);
        persist();
      }
      b.addEventListener("pointermove", move);
      b.addEventListener("pointerup", end);
      b.addEventListener("pointercancel", end);
    });
    b.addEventListener("keydown", (e) => {
      if (
        e.altKey &&
        e.shiftKey &&
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
      ) {
        e.preventDefault();
        const dx =
          e.key === "ArrowRight" ? 20 : e.key === "ArrowLeft" ? -20 : 0;
        const dy = e.key === "ArrowDown" ? 20 : e.key === "ArrowUp" ? -20 : 0;
        b.style.left =
          Math.max(
            0,
            Math.min(stage.clientWidth - 100, parseFloat(b.style.left) + dx),
          ) + "px";
        b.style.top =
          Math.max(
            0,
            Math.min(stage.clientHeight - 100, parseFloat(b.style.top) + dy),
          ) + "px";
        persist();
      }
    });
    b.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      context(
        [
          ["Open", () => actions.run("open", { path })],
          [
            "Reset position",
            () => {
              b.style.left = x + "px";
              b.style.top = y + "px";
              persist();
            },
          ],
        ],
        e,
      );
    });
  }
  root = element("div");
  root.id = "os-root";
  root.setAttribute("role", "main");
  root.setAttribute("aria-label", "Portfolio desktop");
  root.append(element("h1", "os-visually-hidden", "ShlokOS desktop"));
  const strip = element("header", "os-strip");
  launcher = button("ShlokOS launcher", showPalette);
  launcher.classList.add("os-logo");
  launcher.textContent = "ShlokOS";
  const sys = button("System menu", systemMenu);
  sys.textContent = "Menu";
  activeLabel = element("span", "os-active-label", "Desktop");
  workspaceButton = button("Workspace 1 of 4", showWorkspaces);
  clock = element("time", "os-clock");
  strip.append(
    launcher,
    sys,
    activeLabel,
    workspaceButton,
    (() => {
      const b = button("Open windows", showTasks, "workspace");
      b.append(element("span", "", "Windows"));
      return b;
    })(),
    (() => {
      const b = button("Resume", () => actions.run("download"), "download");
      b.append(element("span", "", "Resume"));
      return b;
    })(),
    button("Contact", () => open("~/contact")),
    button("Classic view", () => actions.run("mode", { value: "classic" })),
    clock,
  );
  root.append(strip);
  rail = element("nav", "os-rail");
  rail.setAttribute("aria-label", "Applications");
  const appLinks = navigation;
  for (const [path, title, glyph] of appLinks) {
    const b = button(title, () => actions.run("open", { path }), glyph);
    b.append(element("span", "rail-label", title));
    if (["~/documents/resume.pdf", "@terminal"].includes(path))
      rail.append(element("hr"));
    rail.append(b);
    railButtons.set(path, b);
  }
  const collapse = button("Compact navigation", () => {
    root.dataset.railCompact = String(root.dataset.railCompact !== "true");
    collapse.textContent =
      root.dataset.railCompact === "true"
        ? "Expand navigation"
        : "Compact navigation";
    collapse.setAttribute("aria-label", collapse.textContent);
    preferences.write({
      ...prefs(),
      railCompact: root.dataset.railCompact === "true",
    });
  });
  root.dataset.railCompact = String(prefs().railCompact === true);
  collapse.textContent = prefs().railCompact
    ? "Expand navigation"
    : "Compact navigation";
  collapse.setAttribute("aria-label", collapse.textContent);
  rail.append(collapse);
  root.append(rail);
  const desktop = element("div", "os-desktop");
  const caption = element("div", "os-desktop-caption");
  caption.append(
    element("strong", "", "ShlokOS"),
    element("span", "", "Portfolio"),
  );
  desktop.append(caption);
  stage = element("div", "os-stage");
  desktop.append(stage);
  root.append(desktop);
  document.body.append(root);
  const clampShortcuts = () => {
    for (const b of shortcuts.values()) {
      b.style.left =
        Math.max(
          0,
          Math.min(stage.clientWidth - 100, parseFloat(b.style.left)),
        ) + "px";
      b.style.top =
        Math.max(
          0,
          Math.min(stage.clientHeight - 100, parseFloat(b.style.top)),
        ) + "px";
    }
    persist();
  };
  window.addEventListener("resize", clampShortcuts);
  cleanups.push(() => window.removeEventListener("resize", clampShortcuts));
  const saved = prefs();
  session = ["recruiter", "developer", "guest"].includes(saved.session)
    ? saved.session
    : "guest";
  manager = createWindowManager({
    kernel,
    stage,
    escapeTarget: launcher,
    onChange: refresh,
    onFocus: (record, update) => {
      activeLabel.textContent = record?.title ?? "Desktop";
      if (update) writeURL(record);
      refresh();
    },
    onMenu: windowMenu,
  });
  mobile = createMobileShell({
    root,
    manager,
    actions,
    apps: appLinks,
    overview: showTasks,
    search: showPalette,
  });
  scene = createScene({ root, kernel, manager, preferences });
  for (const [i, path, title, glyph] of [
    [0, "~/documents/resume.pdf", "Resume", "documents"],
    [1, "~/projects", "Projects", "packages"],
    [2, "~/contact", "Contact", "mail"],
  ]) {
    const stored = Array.isArray(saved.icons)
      ? saved.icons.find((s) => s.path === path)
      : null;
    addShortcut(
      path,
      title,
      glyph,
      Math.max(0, Math.min(Number(stored?.x) || 24, stage.clientWidth - 100)),
      Math.max(
        0,
        Math.min(Number(stored?.y) || 24 + i * 112, stage.clientHeight - 100),
      ),
    );
  }
  desktop.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".os-window,.os-shortcut")) return;
    e.preventDefault();
    context(
      [
        ["Home", () => open("~/home")],
        ["Search", showPalette],
        ["Arrange windows", () => manager.tile()],
        ["Switch session", showSessions],
        ["Classic view", () => actions.run("mode", { value: "classic" })],
      ],
      e,
    );
  });
  const outside = (e) => {
    if (menu && !menu.contains(e.target)) closeMenu();
  };
  document.addEventListener("pointerdown", outside);
  cleanups.push(() => document.removeEventListener("pointerdown", outside));
  const onKey = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      showPalette();
    } else if (e.ctrlKey && e.altKey && !e.shiftKey) {
      if (["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        manager.switchWorkspace(
          manager.workspace + (e.key === "ArrowRight" ? 1 : -1),
        );
      }
      if (e.key.toLowerCase() === "o") {
        e.preventDefault();
        showTasks();
      }
      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        manager.tile();
      }
    }
  };
  document.addEventListener("keydown", onKey);
  cleanups.push(() => document.removeEventListener("keydown", onKey));
  const tick = () => {
    const date = new Date();
    clock.dateTime = date.toISOString();
    clock.textContent = new Intl.DateTimeFormat(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  };
  tick();
  clockTimer = setInterval(tick, 30000);
  const click = (e) => {
    const link = e.target.closest('a[href^="#"]');
    if (!link) return;
    const id = link.getAttribute("href").slice(1);
    const file = vfs.all().find((f) => f.node?.id === id);
    if (file) {
      e.preventDefault();
      actions.run("open", { path: file.path });
    }
  };
  root.addEventListener("click", click);
  function route() {
    if (!location.hash.startsWith("#os?")) return false;
    const params = new URLSearchParams(location.hash.slice(4));
    const ws = Number(params.get("workspace"));
    restoring = true;
    manager.switchWorkspace(Number.isInteger(ws) && ws >= 0 && ws < 4 ? ws : 0);
    const path = params.get("file");
    if (path) open(path, { updateURL: false });
    restoring = false;
    return true;
  }
  const hash = () => route();
  window.addEventListener("hashchange", hash);
  window.addEventListener("popstate", hash);
  cleanups.push(() => {
    window.removeEventListener("hashchange", hash);
    window.removeEventListener("popstate", hash);
  });
  function restore() {
    restoring = true;
    for (const geometry of Array.isArray(saved.windows)
      ? saved.windows.slice(0, 20)
      : []) {
      if (
        typeof geometry.path !== "string" ||
        ![
          geometry.x,
          geometry.y,
          geometry.width,
          geometry.height,
          geometry.workspace,
        ].every(Number.isFinite) ||
        !Number.isInteger(geometry.workspace) ||
        geometry.workspace < 0 ||
        geometry.workspace > 3
      )
        continue;
      const safe = { ...geometry, maximized: geometry.maximized === true };
      if (
        !safe.beforeMax ||
        ![
          safe.beforeMax.x,
          safe.beforeMax.y,
          safe.beforeMax.width,
          safe.beforeMax.height,
        ].every(Number.isFinite)
      )
        safe.beforeMax = null;
      const r = open(geometry.path, { geometry: safe, updateURL: false });
      if (r && geometry.state === "minimized") manager.minimize(r.pid);
    }
    manager.switchWorkspace(
      Number.isInteger(saved.workspace) ? saved.workspace : 0,
    );
    restoring = false;
    refresh();
  }
  const legacy =
    location.hash.length > 1 &&
    vfs.all().find((f) => f.node?.id === location.hash.slice(1));
  if (location.hash.startsWith("#os?")) {
    if (Array.isArray(saved.windows) && saved.windows.length) restore();
    restoring = false;
    route();
  } else if (legacy) {
    restoring = false;
    open(legacy.path);
  } else {
    restoring = false;
    if (saved.visited || saved.session) selectSession(session);
    else boot(() => showSessions());
  }

  return Object.freeze({
    open,
    manager,
    notify,
    showPalette,
    showSessions,
    showTasks,
    help,
    replayBoot: () => boot(() => launcher.focus()),
    replayPower: () => {
      dialog?.close();
      scene.powerOn();
    },
    tile: () => manager.tile(),
    switchWorkspace: (value) => manager.switchWorkspace(value),
    destroy() {
      if (disposed) return;
      preferences.write({
        ...prefs(),
        session,
        workspace: manager.workspace,
        windows: manager.snapshot(),
        icons: [...shortcuts].map(([path, b]) => ({
          path,
          x: parseFloat(b.style.left),
          y: parseFloat(b.style.top),
        })),
      });
      disposed = true;
      clearTimeout(saveTimer);
      clearTimeout(noticeTimer);
      clearInterval(clockTimer);
      for (const cleanup of cleanups) cleanup();
      dialog?.close();
      mobile?.destroy();
      scene?.destroy();
      manager.destroy();
      content.restoreAll();
      root.remove();
    },
  });
}
