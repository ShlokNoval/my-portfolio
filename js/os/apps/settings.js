import { element, control, toolbar, on } from "./shared.js";
export function mount(ctx) {
  const { actions } = ctx.kernel;
  ctx.body.append(element("h2", "", "Settings"));
  const form = element("div", "settings-fields");
  ctx.body.append(form);
  function choice(label, id, values, read) {
    const row = element("label", "setting-row");
    row.append(element("span", "", label));
    const select = element("select");
    select.setAttribute("aria-label", label);
    for (const [value, text] of values) {
      const option = element("option", "", text);
      option.value = value;
      select.append(option);
    }
    select.value = read();
    row.append(select);
    form.append(row);
    on(ctx, select, "change", () => actions.run(id, { value: select.value }));
    return () => {
      select.value = read();
    };
  }
  const updates = [
    choice(
      "Wallpaper",
      "wallpaper",
      [
        ["tracker", "Tracker"],
        ["oscilloscope", "Oscilloscope"],
        ["plain", "Plain"],
      ],
      () => ctx.preferences().wallpaper ?? "tracker",
    ),
    choice(
      "Theme",
      "theme",
      [
        ["paper", "Paper"],
        ["ink", "Ink"],
      ],
      () => document.documentElement.dataset.theme || "paper",
    ),
    choice(
      "Motion",
      "motion",
      [
        ["system", "Follow system preference"],
        ["reduced", "Reduce motion"],
      ],
      () => ctx.preferences().motion ?? "system",
    ),
    choice(
      "Sound",
      "sound",
      [
        ["off", "Off"],
        ["on", "On"],
      ],
      () => ctx.preferences().sound ?? "off",
    ),
  ];
  const listener = () => updates.forEach((update) => update());
  on(ctx, window, "os-preferences", listener);
  const bar = toolbar(ctx.body);
  bar.append(
    control(ctx, "Replay power-on tour", () => actions.run("power-intro")),
    control(ctx, "Replay boot", () => actions.run("intro")),
    control(ctx, "Switch session", () => actions.run("session")),
    control(ctx, "Keyboard shortcuts", () => actions.run("shortcuts")),
    control(ctx, "Classic view", () =>
      actions.run("mode", { value: "classic" }),
    ),
  );
  ctx.body.append(
    element(
      "p",
      "app-note",
      "System reduced-motion preferences always take priority. Sound starts only after you enable it.",
    ),
  );
}
