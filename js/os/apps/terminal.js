import { element, control, toolbar, on } from "./shared.js";
import { metrics } from "../kernel/metrics.js";
const descriptions = {
  help: "help - list commands",
  ls: "ls [path] - list children",
  cd: "cd [path] - change directory",
  pwd: "pwd - print working directory",
  cat: "cat <path> - read content",
  tree: "tree [path] - list a subtree",
  open: "open [path] - open with its handler",
  grep: "grep <text> [path] - search content literally",
  find: "find [path] [text] - find file names or paths",
  whoami: "whoami - read About This System",
  neofetch: "neofetch - browser-reported system information",
  history: "history - commands in this terminal",
  clear: "clear - clear output",
  theme: "theme [paper|ink] - change theme",
  contact: "contact - open Mail",
  resume: "resume - download the resume",
  echo: "echo <text> - print text",
  man: "man <command> - command usage",
};
export function tokenize(line) {
  const args = [];
  let word = "",
    quote = "",
    active = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === String.fromCharCode(92) && i + 1 < line.length) {
      word += line[++i];
      active = true;
    } else if (quote) {
      if (c === quote) quote = "";
      else word += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      active = true;
    } else if (/\s/.test(c)) {
      if (active) {
        args.push(word);
        word = "";
        active = false;
      }
    } else {
      word += c;
      active = true;
    }
  }
  if (quote) throw new Error("Close the quoted string and try again.");
  if (active) args.push(word);
  return args;
}
export function mount(ctx) {
  const { vfs, actions } = ctx.kernel;
  let cwd = "~/projects",
    history = [],
    historyIndex = 0,
    draft = "",
    busy = false;
  const bar = toolbar(ctx.body);
  bar.append(
    control(ctx, "Clear output", () => output.replaceChildren()),
    control(
      ctx,
      "Copy output",
      () => actions.run("copy", { text: output.innerText }),
      "copy",
    ),
  );
  const output = element("div", "terminal-output");
  output.setAttribute("role", "log");
  output.setAttribute("aria-live", "polite");
  output.setAttribute("aria-relevant", "additions");
  output.tabIndex = 0;
  const form = element("form", "terminal-prompt"),
    label = element("label", "terminal-cwd"),
    input = element("input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.setAttribute("aria-label", "Terminal command");
  const id = "terminal-command-" + ctx.record.pid;
  input.id = id;
  label.htmlFor = id;
  form.append(
    label,
    input,
    control(ctx, "Run command", () => form.requestSubmit()),
  );
  ctx.body.append(output, form);
  ctx.body.classList.add("terminal-app");
  ctx.cleanup(() => ctx.body.classList.remove("terminal-app"));
  function prompt() {
    label.textContent = cwd + " >";
  }
  prompt();
  function print(text) {
    const row = element("div", "terminal-line");
    const source = String(text);
    let offset = 0;
    for (const match of source.matchAll(/https?:\/\/[^\s<>]+/g)) {
      row.append(document.createTextNode(source.slice(offset, match.index)));
      const a = element("a", "", match[0]);
      a.href = match[0];
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      row.append(a);
      offset = match.index + match[0].length;
    }
    row.append(document.createTextNode(source.slice(offset)));
    output.append(row);
    output.scrollTop = output.scrollHeight;
  }
  function file(path = cwd) {
    const f = vfs.get(path, cwd);
    if (!f) throw new Error(`No such file: ${path}`);
    return f;
  }
  function descendants(path) {
    const resolved = file(path).path;
    return vfs
      .all()
      .filter(
        (f) =>
          resolved === "~" ||
          f.path === resolved ||
          f.path.startsWith(resolved + "/"),
      );
  }
  function tree(path = cwd) {
    const root = file(path);
    const lines = [root.path];
    function visit(p, depth) {
      for (const f of vfs.list(p)) {
        lines.push(
          "  ".repeat(depth) +
            (f.type === "application" ? f.path : f.path.split("/").at(-1)),
        );
        visit(f.path, depth + 1);
      }
    }
    visit(root.path, 1);
    return lines.join("\n");
  }
  async function run(line) {
    const [cmd, ...args] = tokenize(line);
    if (!cmd) return;
    switch (cmd) {
      case "help":
        return Object.values(descriptions).join("\n");
      case "ls":
        return (
          vfs
            .list(file(args[0]).path)
            .map(
              (f) =>
                (f.type === "application" ? f.path : f.path.split("/").at(-1)) +
                (vfs.list(f.path).length ? "/" : ""),
            )
            .join("\n") || "No child entries."
        );
      case "cd": {
        const next = file(args[0] ?? "~");
        if (!vfs.list(next.path).length && next.type !== "directory")
          throw new Error("Not a directory. Use open or cat.");
        cwd = next.path;
        prompt();
        return;
      }
      case "pwd":
        return cwd;
      case "cat":
        if (!args[0]) return descriptions.cat;
        {
          const f = file(args[0]);
          if (f.type === "pdf") return new URL(f.href, location.href).href;
          const links = f.links.map((a) => a.getAttribute("href"));
          return [f.text || tree(f.path), ...links].join("\n");
        }
      case "tree":
        return tree(args[0]);
      case "open":
        actions.run("open", { path: file(args[0]).path });
        return;
      case "grep":
        if (!args[0]) return descriptions.grep;
        return (
          descendants(args[1] ?? cwd)
            .filter((f) => f.text.toLowerCase().includes(args[0].toLowerCase()))
            .map((f) => `${f.path}\n${f.text}`)
            .join("\n\n") || "No matches."
        );
      case "find": {
        const startsPath =
          args[0]?.startsWith("~") || args[0]?.startsWith(".") || !args[0];
        const root = startsPath ? (args[0] ?? cwd) : cwd;
        const query = (startsPath ? args[1] : args[0]) ?? "";
        return (
          descendants(root)
            .filter((f) =>
              `${f.name} ${f.path}`.toLowerCase().includes(query.toLowerCase()),
            )
            .map((f) => f.path)
            .join("\n") || "No matches."
        );
      }
      case "whoami":
        return vfs.get("~/about").text;
      case "neofetch":
        return Object.entries(metrics())
          .map(([key, value]) => `${key}: ${value}`)
          .join("\n");
      case "history":
        return history.map((value, i) => `${i + 1}  ${value}`).join("\n");
      case "clear":
        output.replaceChildren();
        return;
      case "theme":
        await actions.run("theme", args[0] ? { value: args[0] } : {});
        return `Theme: ${document.documentElement.dataset.theme}`;
      case "contact":
        actions.run("open", { path: "~/contact" });
        return;
      case "resume":
        return actions.run("download");
      case "echo":
        return args.join(" ");
      case "man":
        return descriptions[args[0]] ?? "Use help to list commands.";
      case "sudo":
        if (args.join(" ") === "hire shlok") {
          actions.run("open", { path: "~/contact" });
          return;
        }
        return "This terminal is read-only. Use help to list commands.";
      default: {
        const suggestion = Object.keys(descriptions).find((name) =>
          name.startsWith(cmd.slice(0, 2)),
        );
        return `Unknown command: ${cmd}. ${suggestion ? `Try ${suggestion}.` : "Type help for available commands."}`;
      }
    }
  }
  on(ctx, form, "submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const line = input.value.trim();
    if (!line) return;
    busy = true;
    history.push(line);
    historyIndex = history.length;
    draft = "";
    input.value = "";
    print(cwd + " > " + line);
    try {
      const result = await run(line);
      if (result !== undefined) print(result);
    } catch (error) {
      print(error.message);
    } finally {
      busy = false;
    }
  });
  on(ctx, input, "keydown", (e) => {
    if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIndex === history.length) draft = input.value;
      historyIndex = Math.max(
        0,
        Math.min(history.length, historyIndex + (e.key === "ArrowUp" ? -1 : 1)),
      );
      input.value =
        historyIndex === history.length ? draft : history[historyIndex];
    }
    if (e.key === "Tab") {
      e.preventDefault();
      const value = input.value;
      const parts = value.split(/\s+/);
      const last = parts.at(-1);
      let matches;
      if (parts.length === 1)
        matches = Object.keys(descriptions).filter((c) => c.startsWith(last));
      else if (last.startsWith("@"))
        matches = vfs
          .all()
          .filter((f) => f.type === "application" && f.path.startsWith(last))
          .map((f) => f.path);
      else {
        const slash = last.lastIndexOf("/");
        const prefix = slash >= 0 ? last.slice(0, slash + 1) : "";
        let parentPath;
        try {
          parentPath = vfs.resolve(prefix || ".", cwd);
        } catch {
          return;
        }
        matches = vfs
          .list(parentPath)
          .map((f) =>
            f.type === "application"
              ? f.path
              : prefix +
                f.path.split("/").at(-1) +
                (vfs.list(f.path).length ? "/" : ""),
          )
          .filter((p) => p.startsWith(last));
      }
      if (matches.length === 1)
        input.value = parts.slice(0, -1).concat(matches[0]).join(" ");
      else if (matches.length > 1) print(matches.join("  "));
    }
  });
  ctx.activate((options) => {
    if (options.cwd) {
      const next = file(options.cwd);
      if (vfs.list(next.path).length) {
        cwd = next.path;
        prompt();
      }
    }
    input.focus();
  });
  print("Read-only virtual file system. Type help to list commands.");
}
