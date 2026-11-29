import { control, toolbar, element, on } from "./shared.js";
export function mount(ctx) {
  const bar = toolbar(ctx.body);
  for (const [path, label] of [
    ["~/experience", "Experience"],
    ["~/achievements", "Achievements"],
    ["~/education", "Education"],
  ]) {
    const b = control(ctx, label, () =>
      ctx.kernel.actions.run("open", { path }),
    );
    b.setAttribute("aria-pressed", String(ctx.file.path.startsWith(path)));
    bar.append(b);
  }
  ctx.body.classList.add("changelog-app");
  ctx.cleanup(() => ctx.body.classList.remove("changelog-app"));
  ctx.mount(ctx.file.node, ctx.body);
  if (ctx.file.path === "~/achievements") {
    const section = ctx.file.node,
      list = section.querySelector(":scope > .awards-list");
    if (list) {
      const next = list.nextSibling,
        group = element("details", "featured-wins");
      group.open = true;
      group.append(element("summary", "", "Featured wins"));
      list.before(group);
      group.append(list);
      ctx.cleanup(() => {
        section.insertBefore(list, next);
        group.remove();
      });
      const groups = [
        group,
        ...section.querySelectorAll(":scope > details:not(.featured-wins)"),
      ];
      for (const g of groups) {
        const old = g.open;
        ctx.cleanup(() => (g.open = old));
        on(ctx, g, "toggle", () => {
          if (g.open)
            groups.filter((x) => x !== g).forEach((x) => (x.open = false));
        });
      }
    }
  }
}
