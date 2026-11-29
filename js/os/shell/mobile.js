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
  const media = matchMedia(compactQuery),
    home = element("nav", "os-mobile-home");
  home.setAttribute("aria-label", "More navigation");
  home.append(element("h1", "", "More"));
  const grid = element("div", "os-mobile-grid");
  home.append(grid);
  for (const [path, name, glyph] of apps.filter(
    ([p]) => !["~/home", "~/projects", "~/experience", "~/contact"].includes(p),
  )) {
    const b = button(name, () => actions.run("open", { path }), glyph);
    b.append(element("span", "", name));
    grid.append(b);
  }
  grid.append(button("Search", search));
  const dock = element("nav", "os-mobile-dock");
  dock.setAttribute("aria-label", "Main navigation");
  for (const [path, name, glyph] of [
    ["~/home", "Home", "classic"],
    ["~/projects", "Projects", "packages"],
    ["~/experience", "Experience", "changelog"],
    ["~/contact", "Contact", "mail"],
    [null, "More", "workspace"],
  ]) {
    const b = button(
      name,
      () => (path ? actions.run("open", { path }) : manager.home()),
      glyph,
    );
    b.dataset.destination = path || "more";
    b.append(element("span", "", name));
    dock.append(b);
  }
  let start = null;
  dock.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch") start = { x: e.clientX, y: e.clientY };
  });
  dock.addEventListener("pointermove", (e) => {
    if (start && start.y - e.clientY > 35 && Math.abs(start.x - e.clientX) < 70)
      dock.setPointerCapture(e.pointerId);
  });
  dock.addEventListener("pointerup", (e) => {
    if (
      start &&
      start.y - e.clientY > 35 &&
      Math.abs(start.x - e.clientX) < 70
    ) {
      e.preventDefault();
      overview();
    }
    start = null;
  });
  dock.addEventListener("pointercancel", () => (start = null));
  root.append(home, dock);
  function update() {
    root.dataset.compact = String(media.matches);
    const a = manager.active;
    const shown =
      media.matches &&
      !manager.atHome &&
      a &&
      a.state === "running" &&
      a.workspace === manager.workspace;
    root.dataset.phoneHome = String(!shown);
    home.inert = !media.matches || !!shown;
    home.setAttribute("aria-hidden", String(home.inert));
    root.querySelector(".os-desktop").inert = media.matches && !shown;
    for (const b of dock.children) {
      const selected = shown
        ? a.path === b.dataset.destination
        : b.dataset.destination === "more";
      if (selected) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    }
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
