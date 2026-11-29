import { compactQuery } from "../shell/mobile.js";
import { element, button, containFocus } from "../shell/ui.js";
import { createWallpaper } from "./wallpaper.js";

export function createScene({ root, kernel, manager, preferences }) {
  const host = element("div", "os-scene os-wallpaper");
  host.setAttribute("aria-hidden", "true");
  host.dataset.renderer = "static";
  const fallback = element("div", "tracker-static");
  for (let i = 0; i < 16; i++) {
    const mark = element("span");
    mark.style.left = 8 + ((i * 37) % 84) + "%";
    mark.style.top = 9 + ((i * 23) % 80) + "%";
    fallback.append(mark);
  }
  host.append(fallback);
  const desktop = root.querySelector(".os-desktop");
  desktop.prepend(host);
  let engine = null,
    disposed = false,
    intro = null,
    known = new Set();
  try {
    engine = createWallpaper(host);
  } catch {
    host.querySelector("canvas")?.remove();
    host.dataset.renderer = "static";
  }
  const reduced = () =>
    document.documentElement.dataset.motion === "reduced" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const low = () =>
    navigator.hardwareConcurrency <= 2 ||
    navigator.deviceMemory <= 2 ||
    navigator.connection?.saveData ||
    matchMedia(compactQuery).matches;
  function update() {
    if (disposed) return;
    const records = manager.records();
    const covered = records.some(
      (r) =>
        r.workspace === manager.workspace &&
        r.state === "running" &&
        r.maximized,
    );
    const mobileCover = matchMedia(compactQuery).matches;
    const mode = ["tracker", "oscilloscope", "plain"].includes(
      preferences.read().wallpaper,
    )
      ? preferences.read().wallpaper
      : "tracker";
    const pause = document.hidden || covered || mobileCover || !!intro;
    host.dataset.wallpaper = mode;
    host.dataset.paused = String(pause || reduced() || mode === "plain");
    engine?.state({
      pause,
      reduced: reduced(),
      theme: document.documentElement.dataset.theme,
      mode,
    });
    for (const r of records)
      if (!known.has(r.pid))
        engine?.ripple(
          Math.min(host.clientWidth, r.x + r.width / 2),
          Math.min(host.clientHeight, r.y + r.height / 2),
        );
    known = new Set(records.map((r) => r.pid));
    if (intro) {
      if (reduced()) {
        intro.renderer?.destroy();
        intro.renderer = null;
      } else intro.renderer?.render(intro.progress);
    }
  }
  const eligible = (e) =>
    !e.target.closest(
      ".os-window,.os-shortcut,button,a,input,textarea,.os-context,.os-hint",
    );
  const pointer = (e) => {
    if (!eligible(e)) {
      engine?.pointer(null);
      return;
    }
    const b = host.getBoundingClientRect();
    engine?.pointer({ x: e.clientX - b.left, y: e.clientY - b.top });
  };
  const leave = () => engine?.pointer(null);
  const click = (e) => {
    if (!eligible(e)) return;
    const b = host.getBoundingClientRect();
    engine?.ripple(e.clientX - b.left, e.clientY - b.top);
  };
  desktop.addEventListener("pointermove", pointer, { passive: true });
  desktop.addEventListener("pointerleave", leave);
  desktop.addEventListener("click", click);
  window.addEventListener("os-preferences", update);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("resize", update);
  update();
  function powerOn(done = () => {}) {
    if (disposed) return;
    intro?.finish();
    const previous = document.activeElement;
    const panel = element("section", "os-power-intro");
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-modal", "true");
    panel.setAttribute("aria-label", "Power-on tour");
    const controls = element("nav", "os-power-controls");
    const title = element("h1", "", "ShlokOS");
    const note = element("p", "", "Scroll to power on. Escape skips the tour.");
    let finished = false,
      timer;
    const inerted = [...root.children].map((el) => [el, el.inert]);
    inerted.forEach(([el]) => (el.inert = true));
    const tourHost = element("div", "os-scene os-tour-stage is-power-on");
    root.append(tourHost);
    const scroller = element("div", "os-power-scroll");
    scroller.tabIndex = 0;
    scroller.setAttribute("role", "region");
    scroller.setAttribute("aria-label", "Scroll through system architecture");
    scroller.append(element("div", "os-power-distance"));
    const labels = element("div", "os-power-layers");
    ["Data / VFS", "Apps", "Window manager", "Shell"].forEach((text) =>
      labels.append(element("span", "", text)),
    );
    const finish = (path) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      panel.remove();
      intro?.renderer?.destroy();
      tourHost.remove();
      inerted.forEach(([el, value]) => (el.inert = value));
      intro = null;
      preferences.write({ ...preferences.read(), powerIntroSeen: true });
      update();
      if (!disposed) {
        done(path);
        if (path) kernel.actions.run("open", { path });
        else if (previous?.isConnected) previous.focus();
      }
    };
    intro = { progress: 0, finish };
    controls.append(
      button("Skip intro", () => finish()),
      button("Resume", () => finish("~/documents/resume.pdf")),
      button("Projects", () => finish("~/projects")),
      button("Contact", () => finish("~/contact")),
      button("Classic view", () => {
        finish();
        kernel.actions.run("mode", { value: "classic" });
      }),
    );
    panel.append(title, note, controls, scroller, labels);
    root.append(panel);
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      } else containFocus(e, panel, controls.firstChild);
    });
    scroller.addEventListener(
      "scroll",
      () => {
        if (!intro) return;
        intro.progress =
          scroller.scrollTop /
          Math.max(1, scroller.scrollHeight - scroller.clientHeight);
        panel.style.setProperty("--power-progress", intro.progress);
        update();
        if (intro.progress > 0.985) finish();
      },
      { passive: true },
    );
    controls.firstChild.focus();
    update();
    const ticket = intro;
    if (!reduced() && !low())
      import("./tour.js")
        .then(({ createTourRenderer }) => {
          if (disposed || intro !== ticket || reduced()) return;
          try {
            ticket.renderer = createTourRenderer(tourHost);
            update();
          } catch {}
        })
        .catch(() => {});
    timer = setTimeout(() => finish(), 10000);
  }

  return {
    update,
    powerOn,
    shouldIntroduce: () => false,
    destroy() {
      disposed = true;
      intro?.finish();
      engine?.destroy();
      desktop.removeEventListener("pointermove", pointer);
      desktop.removeEventListener("pointerleave", leave);
      desktop.removeEventListener("click", click);
      window.removeEventListener("os-preferences", update);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("resize", update);
      host.remove();
    },
  };
}
