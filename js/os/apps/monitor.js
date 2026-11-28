import { element, control } from "./shared.js";

import { metrics } from "../kernel/metrics.js";

export function mount(ctx) {
  ctx.body.append(element("h2", "", "System Monitor"));
  const stats = element("dl", "system-stats"),
    list = element("div", "process-list");
  ctx.body.append(stats, element("h3", "", "Processes"), list);

  let frame = null,
    start = 0,
    count = 0,
    fps = null,
    disposed = false;

  function visible() {
    return (
      !document.hidden &&
      !ctx.record.el.hidden &&
      !ctx.manager
        .records()
        .some(
          (r) =>
            r.pid !== ctx.record.pid &&
            r.maximized &&
            r.state === "running" &&
            r.workspace === ctx.record.workspace &&
            r.el.dataset.active === "true",
        )
    );
  }

  function sample(t) {
    frame = null;
    if (disposed || !visible()) {
      start = 0;
      count = 0;
      fps = null;
      return;
    }
    if (!start) start = t;
    count++;
    if (t - start >= 1000) {
      fps = ((count - 1) * 1000) / (t - start);
      count = 0;
      start = t;
    }
    frame = requestAnimationFrame(sample);
  }

  function update() {
    if (visible()) {
      if (frame === null) frame = requestAnimationFrame(sample);
    } else {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      start = count = 0;
      fps = null;
    }

    stats.replaceChildren();
    const values = metrics(fps);
    if (visible() && fps === null)
      values["Measured frame rate"] = "Collecting sample";
    for (const [key, value] of Object.entries(values))
      stats.append(element("dt", "", key), element("dd", "", value));
  }

  function processes() {
    list.replaceChildren();
    for (const p of ctx.kernel.processes.list()) {
      const row = element("div", "process-row");
      row.append(
        element(
          "span",
          "",
          `${String(p.pid).padStart(4, "0")} · ${p.title} · ${p.state} · workspace ${p.workspace + 1}`,
        ),
        control(
          ctx,
          `End process ${p.pid}`,
          () =>
            ctx.kernel.actions.run("process", {
              pid: p.pid,
              operation: "kill",
            }),
          "close",
        ),
      );
      list.append(row);
    }
  }

  const unsubscribe = ctx.kernel.processes.subscribe(processes);
  const interval = setInterval(update, 1000);
  update();
  processes();
  ctx.cleanup(() => {
    disposed = true;
    clearInterval(interval);
    if (frame !== null) cancelAnimationFrame(frame);
    unsubscribe();
  });
}
