import { commands } from "../kernel/commands.js";
import { element, control } from "./shared.js";
export function mount(ctx) {
  const d = ctx.kernel.presentation,
    actions = ctx.kernel.actions;
  ctx.body.classList.add("home-app");
  ctx.cleanup(() => ctx.body.classList.remove("home-app"));
  ctx.body.append(
    element("p", "home-eyebrow", d.hero.eyebrow),
    element("h1", "home-heading", d.hero.headline),
    element("p", "home-summary", d.hero.intro),
    element("p", "home-study-line", d.hero.study),
  );
  if (d.status)
    ctx.body.append(
      element("p", "home-current", `${d.status.title} · ${d.status.detail}`),
    );
  const proof = element("div", "home-proof");
  d.proof.forEach((t) => proof.append(element("span", "", t)));
  ctx.body.append(proof);
  const primary = element("div", "home-primary");
  for (const [label, path] of [
    ["Resume", "~/documents/resume.pdf"],
    ["Projects", "~/projects"],
    ["Contact", "~/contact"],
  ])
    primary.append(
      control(ctx, label, () =>
        actions.run(label === "Resume" ? "download" : "open", { path }),
      ),
    );
  ctx.body.append(primary);
  const tiles = element("nav", "home-tiles");
  tiles.setAttribute("aria-label", "Explore portfolio");
  for (const [label, path, count, unit] of [
    ["Experience", "~/experience", d.counts.experience, "roles"],
    ["Achievements", "~/achievements", d.counts.achievements, "entries"],
    ["Skills", "~/skills", d.counts.skills, "skills"],
    ["About", "~/about", d.counts.about, "paragraphs"],
    ["Education", "~/education", d.counts.education, "entries"],
    ["Terminal", "@terminal", commands.length, "commands"],
  ]) {
    const b = control(ctx, label, () => actions.run("open", { path }));
    b.append(element("small", "", `${count} ${unit}`));
    tiles.append(b);
  }
  ctx.body.append(tiles);
  const links = element("div", "home-links");
  Object.values(d.links).forEach((l) => {
    const a = element("a", "", l.label);
    a.href = l.href;
    if (!l.href.startsWith("mailto:")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    links.append(a);
  });
  ctx.body.append(
    links,
    element("p", "home-availability", d.availability),
    element("p", "app-note", "Press Ctrl+K to search everything."),
  );
}
