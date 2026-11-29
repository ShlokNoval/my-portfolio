import { element, control, toolbar, on } from "./shared.js";
import { commands } from "../kernel/commands.js";
import { metrics } from "../kernel/metrics.js";
function distance(a, b) {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      prev = old;
    }
  }
  return row[b.length];
}
export function mount(ctx) {
  const { presentation: d, actions } = ctx.kernel;
  let history = [],
    index = 0,
    draft = "",
    busy = false;
  ctx.body.classList.add("terminal-app");
  ctx.cleanup(() => ctx.body.classList.remove("terminal-app"));
  const bar = toolbar(ctx.body),
    output = element("div", "terminal-output");
  output.setAttribute("role", "log");
  output.setAttribute("aria-live", "polite");
  output.tabIndex = 0;
  bar.append(
    control(ctx, "Clear output", () => output.replaceChildren()),
    control(ctx, "Copy output", () =>
      actions.run("copy", { text: output.innerText }),
    ),
  );
  const chips = element("div", "terminal-chips");
  chips.setAttribute("aria-label", "Commands");
  const form = element("form", "terminal-prompt"),
    label = element("label", "", "shlok >"),
    wrap = element("div", "terminal-input-wrap"),
    ghost = element("span", "terminal-ghost"),
    input = element("input");
  input.id = "command-" + ctx.record.pid;
  label.htmlFor = input.id;
  input.setAttribute("aria-label", "Terminal command");
  input.autocomplete = "off";
  input.spellcheck = false;
  ghost.setAttribute("aria-hidden", "true");
  wrap.append(ghost, input);
  form.append(
    label,
    wrap,
    control(ctx, "Run", () => form.requestSubmit()),
  );
  ctx.body.append(output, chips, form);
  function print(text) {
    const row = element("p", "terminal-line");
    row.textContent = text;
    output.append(row);
    output.scrollTop = output.scrollHeight;
  }
  function link(l) {
    if (!l) return;
    const a = element("a", "terminal-link", l.label);
    a.href = l.href;
    if (!l.href.startsWith("mailto:")) {
      a.target = "_blank";
      a.rel = "noopener noreferrer";
    }
    output.append(a);
  }
  function rows(items) {
    items.slice(0, 15).forEach(print);
    if (items.length > 15) {
      const details = element("details");
      details.append(
        element("summary", "", `Show ${items.length - 15} more entries`),
      );
      items
        .slice(15)
        .forEach((t) => details.append(element("p", "terminal-line", t)));
      output.append(details);
    }
  }
  function suggest() {
    const value = input.value.toLowerCase();
    const match = commands.find((c) => c.startsWith(value));
    ghost.textContent =
      value && match ? input.value + match.slice(value.length) : "";
  }
  async function execute(line) {
    if (busy || !line.trim()) return;
    busy = true;
    history.push(line);
    index = history.length;
    input.value = "";
    ghost.textContent = "";
    const [raw, ...args] = line.trim().toLowerCase().split(/\s+/);
    let cmd = raw;
    try {
      if (
        !commands.includes(cmd) &&
        !["whoami", "neofetch", "sudo"].includes(cmd)
      ) {
        const match = commands
          .map((c) => [c, distance(c, cmd)])
          .sort((a, b) => a[1] - b[1])[0];
        print(`Did you mean ${match[0]}?`);
        output.append(control(ctx, match[0], () => execute(match[0])));
        return;
      }
      print("shlok > " + cmd + (args.length ? " " + args.join(" ") : ""));
      switch (cmd) {
        case "help":
          rows([
            "about · projects · experience · achievements · skills · education",
            "resume · contact · github · linkedin · email",
            "home · theme · clear · help",
            "project 1 or project annada: project details",
            "achievements all: every award and leadership entry",
          ]);
          break;
        case "about":
        case "whoami":
          rows(d.about);
          break;
        case "projects":
          rows(
            d.projects.map(
              (p, i) =>
                `${i + 1}. ${p.title}${p.tagline ? " - " + p.tagline : ""}`,
            ),
          );
          break;
        case "project": {
          if (!args.length) {
            rows(
              d.projects.map(
                (p, i) =>
                  `${i + 1}. ${p.title}${p.tagline ? " - " + p.tagline : ""}`,
              ),
            );
            break;
          }
          const term = args.join(" ");
          const found = /^\d+$/.test(term)
            ? d.projects[Number(term) - 1]
            : d.projects.find((p) => p.title.toLowerCase().includes(term));
          if (!found) {
            print("Choose a project number or part of its name.");
            break;
          }
          rows([found.title, found.description, found.tags.join(" · ")]);
          found.links.forEach(link);
          break;
        }
        case "experience":
          rows(d.experience.map((r) => `${r.title} · ${r.detail} · ${r.date}`));
          break;
        case "achievements":
          rows(args[0] === "all" ? [...d.awards, ...d.leadership] : d.featured);
          break;
        case "skills":
          rows(d.skills.map((g) => `${g.title}: ${g.items.join(" · ")}`));
          break;
        case "education":
          rows(d.education.map((r) => r.text));
          break;
        case "resume":
          await actions.run("download");
          print("Resume download requested.");
          break;
        case "contact":
          print(d.availability);
          link(d.links.email);
          output.append(
            control(ctx, "Open Contact", () =>
              actions.run("open", { path: "~/contact" }),
            ),
          );
          break;
        case "github":
        case "linkedin":
          link(d.links[cmd]);
          window.open(d.links[cmd].href, "_blank", "noopener,noreferrer");
          break;
        case "email":
          await actions.run("copy");
          print("Email copied.");
          link(d.links.email);
          break;
        case "home":
          actions.run("open", { path: "~/home" });
          break;
        case "theme":
          await actions.run("theme");
          print("Theme changed.");
          break;
        case "clear":
          output.replaceChildren();
          break;
        case "neofetch":
          rows(Object.entries(metrics()).map(([k, v]) => `${k}: ${v}`));
          break;
        case "sudo":
          if (args.join(" ") === "hire shlok")
            actions.run("open", { path: "~/contact" });
          else print("Did you mean help?");
          break;
      }
    } catch {
      print("That action could not finish. Please try again.");
    } finally {
      busy = false;
      output.scrollTop = output.scrollHeight;
    }
  }
  for (const command of [
    "about",
    "projects",
    "experience",
    "skills",
    "achievements",
    "resume",
    "contact",
    "help",
  ])
    chips.append(control(ctx, command, () => execute(command)));
  on(ctx, form, "submit", (e) => {
    e.preventDefault();
    execute(input.value);
  });
  on(ctx, input, "input", suggest);
  on(ctx, input, "keydown", (e) => {
    if (e.key === "Tab" && ghost.textContent) {
      e.preventDefault();
      input.value = ghost.textContent;
      ghost.textContent = "";
    }
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      if (index === history.length) draft = input.value;
      index = Math.max(
        0,
        Math.min(history.length, index + (e.key === "ArrowUp" ? -1 : 1)),
      );
      input.value = index === history.length ? draft : history[index];
      suggest();
    }
  });
  ctx.activate(() => input.focus());
  print("Choose a command below, or type help.");
}
