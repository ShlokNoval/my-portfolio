import { control, toolbar } from "./shared.js";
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
}
