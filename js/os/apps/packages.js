import { element, control, toolbar, on, restoreAttribute } from "./shared.js";
export function mount(ctx) {
  const { vfs, actions } = ctx.kernel;
  const overview = ctx.file.path === "~/projects";
  const bar = toolbar(ctx.body);
  let search, filters, status, filterGroup;
  ctx.body.classList.add("packages-app");
  ctx.cleanup(() => ctx.body.classList.remove("packages-app"));
  const projects = overview ? vfs.list("~/projects") : [ctx.file];
  if (overview) {
    search = element("input");
    search.type = "search";
    search.placeholder = "Filter packages";
    search.setAttribute("aria-label", "Filter packages by name or technology");
    bar.append(search);
    filters = element("div", "app-tag-filters");
    filters.setAttribute("aria-label", "Technology filters");
    filterGroup = element("details", "package-filter-group");
    filterGroup.append(element("summary", "", "Technology filters"), filters);
    ctx.body.append(filterGroup);
    status = element("p", "app-result-count");
    status.setAttribute("role", "status");
    ctx.body.append(status);
  } else
    bar.append(
      control(ctx, "All packages", () =>
        actions.run("open", { path: "~/projects" }),
      ),
    );
  ctx.mount(ctx.file.node, ctx.body);
  let tag = "";
  const buttons = new Map();
  function apply() {
    const query = search?.value.trim().toLowerCase() ?? "";
    let count = 0;
    projects.forEach((project) => {
      const show =
        (!tag || project.tags.includes(tag)) &&
        project.text.toLowerCase().includes(query);
      project.node.hidden = !show;
      if (show) count++;
    });
    if (status)
      status.textContent = `${count} of ${projects.length} packages${tag ? " - " + tag : ""}`;
    for (const [value, b] of buttons)
      b.setAttribute("aria-pressed", String(value === tag));
  }
  if (overview) {
    for (const value of ["", ...new Set(projects.flatMap((f) => f.tags))]) {
      const b = control(ctx, value || "All technologies", () => {
        tag = value;
        apply();
      });
      b.setAttribute("aria-pressed", String(!value));
      buttons.set(value, b);
      filters.append(b);
    }
    on(ctx, search, "input", apply);
  }
  for (const project of projects) {
    const oldHidden = project.node.hidden;
    ctx.cleanup(() => (project.node.hidden = oldHidden));
    for (const link of project.node.querySelectorAll(".btn-repo")) {
      const textNodes = [...link.childNodes];
      link.replaceChildren(document.createTextNode("Source"));
      ctx.cleanup(() => link.replaceChildren(...textNodes));
    }
    if (overview) {
      const b = control(ctx, "Open package", () =>
        actions.run("open", { path: project.path }),
      );
      b.classList.add("package-open");
      project.node.querySelector(".project-copy").append(b);
      ctx.cleanup(() => b.remove());
    }
    for (const span of project.node.querySelectorAll(".tech-stack span")) {
      const value = span.textContent.trim();
      restoreAttribute(ctx, span, "role", "button");
      restoreAttribute(ctx, span, "tabindex", "0");
      restoreAttribute(ctx, span, "aria-label", `Filter packages by ${value}`);
      const activate = () => {
        if (overview) {
          tag = value;
          apply();
        } else actions.run("open", { path: "~/projects", filter: value });
      };
      on(ctx, span, "click", activate);
      on(ctx, span, "keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          activate();
        }
      });
    }
  }
  if (overview) {
    ctx.activate((options) => {
      if (typeof options.filter === "string") {
        tag = options.filter;
        filterGroup.open = Boolean(tag);
        apply();
      }
    });
    tag = ctx.options.filter ?? "";
    filterGroup.open = Boolean(tag);
    apply();
  }
}
