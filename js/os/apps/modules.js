import { element, control, toolbar, on } from "./shared.js";
export function mount(ctx) {
  const bar = toolbar(ctx.body);
  if (ctx.file.path !== "~/skills")
    bar.append(
      control(ctx, "All modules", () =>
        ctx.kernel.actions.run("open", { path: "~/skills" }),
      ),
    );
  else {
    const categories = ctx.kernel.vfs.list("~/skills");
    const label = element("label", "", "Category");
    const select = element("select");
    select.setAttribute("aria-label", "Module category");
    select.append(element("option", "", "All categories"));
    categories.forEach((f) => {
      const o = element("option", "", f.name);
      o.value = f.path;
      select.append(o);
    });
    label.append(select);
    bar.append(label);
    on(ctx, select, "change", () => {
      const node = ctx.kernel.vfs.get(select.value)?.node;
      if (node) node.scrollIntoView({ block: "start" });
    });
  }
  ctx.mount(ctx.file.node, ctx.body);
}
