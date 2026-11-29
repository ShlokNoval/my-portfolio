import { element, button } from "./ui.js";
export const compactQuery = "(max-width: 760px), (pointer: coarse)";
export function createMobileShell({
  root,
  manager,
  actions,
  apps,
  overview,
  search,
}) {
  const media = matchMedia(compactQuery);
  const home = element("nav", "os-mobile-home");
  home.setAttribute("aria-label", "Home screen applications");
  const grid = element("div", "os-mobile-grid");
  home.append(element("h1", "", "Applications"));
  const quick = element("div", "os-mobile-quick");
  for (const [name, path] of [
    ["Resume", "~/documents/resume.pdf"],
    ["Projects", "~/projects"],
    ["Contact", "~/contact"],
  ])
    quick.append(button(name, () => actions.run("open", { path })));
  home.append(quick, grid);
  for (const [path, name, glyph] of apps) {
    const b = button(name, () => actions.run("open", { path }), glyph);
    b.append(element("span", "", name));
    grid.append(b);
  }
  const dock = element("nav", "os-mobile-dock");
  dock.setAttribute("aria-label", "Phone navigation");
  let history = [],
    last = null,
    backing = false;
  const back = () => {
    history = history.filter((pid) =>
      manager.records().some((r) => r.pid === pid),
    );
    history.pop();
    const pid = history.at(-1);
    backing = true;
    if (pid) manager.focus(pid);
    else manager.home();
    backing = false;
  };
  dock.append(
    button("Back", back, "back"),
    button("Home screen", () => manager.home(), "classic"),
    button("App switcher", overview, "workspace"),
    button("Search", search, "search"),
  );
  // Gesture is confined to the navigation bar so native app scrolling stays native.
  let start = null;
  dock.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "touch") return;
    start = { x: e.clientX, y: e.clientY };
  });
  let suppressClick = false;
  dock.addEventListener("pointermove", (e) => {
    if (start && start.y - e.clientY > 35 && Math.abs(e.clientX - start.x) < 70)
      dock.setPointerCapture(e.pointerId);
  });
  dock.addEventListener(
    "click",
    (e) => {
      if (suppressClick) {
        suppressClick = false;
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true,
  );
  dock.addEventListener("pointerup", (e) => {
    if (!start) return;
    const dy = start.y - e.clientY,
      dx = e.clientX - start.x;
    start = null;
    if (dy > 35 && Math.abs(dx) < 70) {
      e.preventDefault();
      suppressClick = true;
      setTimeout(() => {
        suppressClick = false;
      }, 0);
      overview();
    }
  });
  dock.addEventListener("pointercancel", () => (start = null));
  root.append(home, dock);
  function update() {
    root.dataset.compact = String(media.matches);
    const active = manager.active;
    const shown =
      media.matches &&
      !manager.atHome &&
      active &&
      active.state === "running" &&
      active.workspace === manager.workspace;
    root.dataset.phoneHome = String(!shown);
    home.inert = !media.matches || !!shown;
    root.querySelector(".os-desktop").inert = media.matches && !shown;
    if (shown && last !== active.pid) {
      if (!backing) history.push(active.pid);
      last = active.pid;
    } else if (!shown) last = null;
    home.setAttribute("aria-hidden", String(!media.matches || !!shown));
  }
  media.addEventListener("change", update);
  update();
  return {
    update,
    destroy() {
      media.removeEventListener("change", update);
      home.remove();
      dock.remove();
    },
  };
}
