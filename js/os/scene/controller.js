import { compactQuery } from "../shell/mobile.js";
import { graphModel } from "./model.js";
import { element, button, containFocus } from "../shell/ui.js";

export function createScene({ root, kernel, manager, preferences }) {
  const model = graphModel(kernel.vfs);
  const host = element("div", "os-scene");
  host.setAttribute("aria-label", "Projects and skills graph");
  host.setAttribute("role", "group");
  host.dataset.renderer = "static";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 1000 700");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  const lines = model.edges.map(([a, b]) => {
    const line = document.createElementNS(svg.namespaceURI, "line");
    for (const [key, value] of Object.entries({
      x1: 50 + model.nodes[a].x * 11,
      y1: 50 - model.nodes[a].y * 15,
      x2: 50 + model.nodes[b].x * 11,
      y2: 50 - model.nodes[b].y * 15,
    }))
      line.setAttribute(key, value + "%");
    svg.append(line);
    return line;
  });
  host.append(svg);
  const nodes = element("div", "os-graph-nodes");
  nodes.setAttribute("role", "group");
  nodes.setAttribute(
    "aria-label",
    "Graph nodes. Use arrow keys to navigate, Enter to open.",
  );
  let hover = null,
    active = null,
    engine = null,
    disposed = false,
    intro = null,
    loading = null;
  const buttons = model.nodes.map((n, i) => {
    const b = button(n.name, () =>
      kernel.actions.run("open", { path: n.path }),
    );
    b.className = "os-graph-node";
    b.dataset.type = n.type;
    b.dataset.path = n.path;
    b.setAttribute("aria-label", `${n.name}, ${n.type}`);
    b.title = n.name;
    b.tabIndex = i === 0 ? 0 : -1;
    b.style.left = 50 + n.x * 11 + "%";
    b.style.top = 50 - n.y * 15 + "%";
    b.addEventListener("pointerenter", () => highlight(n.path));
    b.addEventListener("pointerleave", () => highlight(null));
    b.addEventListener("focus", () => highlight(n.path));
    b.addEventListener("blur", () => highlight(null));
    b.addEventListener("keydown", (e) => {
      if (
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "Home",
          "End",
        ].includes(e.key)
      )
        return;
      e.preventDefault();
      const visible = buttons.filter((x) => x.getClientRects().length);
      const current = visible.indexOf(b);
      const next =
        e.key === "Home"
          ? visible[0]
          : e.key === "End"
            ? visible.at(-1)
            : visible[
                (current +
                  (["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1) +
                  visible.length) %
                  visible.length
              ];
      buttons.forEach((x) => (x.tabIndex = x === next ? 0 : -1));
      next?.focus();
    });
    nodes.append(b);
    return b;
  });
  host.append(nodes);
  root.querySelector(".os-desktop").prepend(host);
  function highlight(path) {
    hover = path;
    const chosen = hover || active;
    const index = model.nodes.findIndex((n) => n.path === chosen);
    const related = new Set([index]);
    model.edges.forEach(([a, b], i) => {
      const hit = a === index || b === index;
      if (hit) {
        related.add(a);
        related.add(b);
      }
      lines[i].classList.toggle("is-related", hit);
    });
    buttons.forEach(
      (b, i) => (b.dataset.related = String(index >= 0 && related.has(i))),
    );
    host.dataset.active = chosen || "";
    engine?.highlight(index, related);
  }
  const reduced = () =>
    document.documentElement.dataset.motion === "reduced" ||
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const low = () =>
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    navigator.connection?.saveData ||
    matchMedia(compactQuery).matches;
  async function load() {
    if (disposed || engine || loading || reduced() || low()) return;
    loading = import("./webgl.js")
      .then(({ createGraphRenderer }) => {
        if (disposed || reduced() || low()) return;
        engine = createGraphRenderer(host, model, buttons);
        if (engine) {
          host.dataset.renderer = "webgl";
          svg.style.display = "none";
          highlight(hover);
          update();
        }
      })
      .catch(() => {
        host.dataset.renderer = "static";
      })
      .finally(() => (loading = null));
    return loading;
  }
  function update() {
    if (disposed) return;
    active =
      manager.active?.workspace === manager.workspace
        ? manager.active.path
        : null;
    const covered = manager
      .records()
      .some(
        (r) =>
          r.workspace === manager.workspace &&
          r.state === "running" &&
          r.maximized,
      );
    const pause = document.hidden || (!intro && covered) || reduced() || low();
    host.dataset.paused = String(pause);
    host.inert = !intro && (covered || matchMedia(compactQuery).matches);
    engine?.state({
      pause,
      reduced: reduced() || low(),
      theme: document.documentElement.dataset.theme,
      intro: intro?.progress ?? null,
    });
    highlight(hover);
  }
  function preference() {
    update();
    if (!engine) void load();
  }
  const pointer = (e) => {
    if (!reduced())
      engine?.pointer(
        e.clientX / innerWidth - 0.5,
        e.clientY / innerHeight - 0.5,
      );
  };
  window.addEventListener("pointermove", pointer, { passive: true });
  window.addEventListener("os-preferences", preference);
  document.addEventListener("visibilitychange", update);
  window.addEventListener("resize", preference);
  const lazy = setTimeout(() => void load(), 180);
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
    // Move the same scene above the shell for the tour; no second canvas.
    const parent = host.parentNode,
      next = host.nextSibling;
    root.append(host);
    host.classList.add("is-power-on");
    nodes.hidden = true;
    svg.style.display = "none";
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
      host.classList.remove("is-power-on");
      parent.insertBefore(host, next?.parentNode === parent ? next : null);
      nodes.hidden = false;
      svg.style.display = host.dataset.renderer === "webgl" ? "none" : "";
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
    void load();
    timer = setTimeout(() => finish(), 10000);
  }
  return {
    update,
    powerOn,
    shouldIntroduce: () =>
      !preferences.read().powerIntroSeen && !reduced() && !low(),
    destroy() {
      disposed = true;
      intro?.finish();
      clearTimeout(lazy);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("os-preferences", preference);
      window.removeEventListener("resize", preference);
      document.removeEventListener("visibilitychange", update);
      engine?.destroy();
      host.remove();
    },
  };
}
