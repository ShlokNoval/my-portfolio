import { element, control, toolbar, on } from "./shared.js";
export function mount(ctx) {
  const { vfs, actions } = ctx.kernel;
  let cwd = ctx.file.path === "@files/projects" ? "~/projects" : ctx.file.path,
    history = [cwd],
    cursor = 0,
    selected = null,
    grid = false;
  if (!vfs.get(cwd)) cwd = "~";
  const bar = toolbar(ctx.body),
    back = control(ctx, "Back", () => travel(-1)),
    forward = control(ctx, "Forward", () => travel(1)),
    up = control(ctx, "Parent directory", () => go(parent(cwd))),
    openButton = control(ctx, "Open selected", () => openSelected()),
    peek = control(ctx, "Quick look (Space)", () => quickLook()),
    layout = control(ctx, "Grid view", () => {
      grid = !grid;
      list.dataset.layout = grid ? "grid" : "list";
      layout.textContent = grid ? "List view" : "Grid view";
      layout.setAttribute("aria-label", layout.textContent);
    });
  bar.append(back, forward, up, openButton, peek, layout);
  const crumbs = element("nav", "app-breadcrumbs");
  crumbs.setAttribute("aria-label", "File location");
  ctx.body.append(crumbs);
  const split = element("div", "files-layout"),
    tree = element("div", "files-tree"),
    list = element("div", "files-list");
  tree.setAttribute("role", "tree");
  tree.setAttribute("aria-label", "File system");
  list.setAttribute("role", "listbox");
  list.setAttribute("aria-label", "Files");
  split.append(tree, list);
  ctx.body.append(split);
  function parent(path) {
    const i = path.lastIndexOf("/");
    return i < 0 ? "~" : path.slice(0, i);
  }
  function canBrowse(file) {
    return file && vfs.list(file.path).length > 0 && file.type !== "project";
  }
  function treeItem(file, level, group) {
    const item = element("div", "tree-item"),
      b = control(ctx, file.name, () => {
        if (canBrowse(file) || file.type === "directory") {
          if (b.getAttribute("aria-expanded") === "false") expand(true);
          go(file.path);
        } else actions.run("open", { path: file.path });
      });
    b.textContent = file.name;
    b.setAttribute("role", "treeitem");
    b.setAttribute("aria-level", level);
    b.dataset.path = file.path;
    b.dataset.parent = parent(file.path);
    b.tabIndex = level === 1 ? 0 : -1;
    item.append(b);
    group.append(item);
    const kids = vfs.list(file.path);
    let children;
    function expand(value) {
      if (!kids.length) return;
      b.setAttribute("aria-expanded", String(value));
      if (!children) {
        children = element("div", "tree-children");
        children.setAttribute("role", "group");
        item.append(children);
        kids.forEach((f) => treeItem(f, level + 1, children));
      }
      children.hidden = !value;
    }
    if (kids.length) {
      b.setAttribute("aria-expanded", "false");
      on(ctx, b, "dblclick", () =>
        expand(b.getAttribute("aria-expanded") !== "true"),
      );
    }
    on(ctx, b, "focus", () => {
      tree
        .querySelectorAll('[role="treeitem"]')
        .forEach((n) => (n.tabIndex = n === b ? 0 : -1));
    });
    on(ctx, b, "keydown", (e) => {
      const visible = [...tree.querySelectorAll('[role="treeitem"]')].filter(
        (n) => n.getClientRects().length,
      );
      const index = visible.indexOf(b);
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        visible[
          Math.max(
            0,
            Math.min(
              visible.length - 1,
              index + (e.key === "ArrowDown" ? 1 : -1),
            ),
          )
        ]?.focus();
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        if (b.getAttribute("aria-expanded") === "true")
          children?.querySelector("button")?.focus();
        else expand(true);
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (b.getAttribute("aria-expanded") === "true") expand(false);
        else
          tree
            .querySelector(`[data-path="${CSS.escape(parent(file.path))}"]`)
            ?.focus();
      }
      if (e.key === "Home") {
        e.preventDefault();
        visible[0]?.focus();
      }
      if (e.key === "End") {
        e.preventDefault();
        visible.at(-1)?.focus();
      }
    });
  }
  treeItem(vfs.get("~"), 1, tree);
  function select(file) {
    selected = file;
    for (const row of list.children) {
      row.setAttribute("aria-selected", String(row.dataset.path === file.path));
      row.tabIndex = row.dataset.path === file.path ? 0 : -1;
    }
    openButton.disabled = false;
    peek.disabled = false;
  }
  function openSelected() {
    if (!selected) return;
    if (canBrowse(selected) || selected.type === "directory") go(selected.path);
    else actions.run("open", { path: selected.path });
  }
  function quickLook() {
    if (!selected) return;
    const file = selected;
    const { dialog, box } = ctx.modal("Quick look");
    box.append(
      element("p", "eyebrow", file.path),
      element("h3", "", file.name),
      element(
        "pre",
        "app-preview",
        file.type === "pdf" ? file.href : file.text || "Directory",
      ),
    );
    box.append(
      control(ctx, "Open", () => {
        dialog.close();
        actions.run("open", { path: file.path });
      }),
    );
  }
  function go(path, record = true) {
    if (!vfs.get(path)) return;
    cwd = path;
    if (record) {
      history = history.slice(0, cursor + 1);
      history.push(cwd);
      cursor++;
    }
    render();
  }
  function travel(delta) {
    cursor = Math.max(0, Math.min(history.length - 1, cursor + delta));
    go(history[cursor], false);
  }
  function render() {
    back.disabled = cursor === 0;
    forward.disabled = cursor === history.length - 1;
    up.disabled = cwd === "~";
    crumbs.replaceChildren();
    list.replaceChildren();
    selected = null;
    openButton.disabled = peek.disabled = true;
    const parts = cwd.split("/");
    parts.forEach((part, i) => {
      const path = parts.slice(0, i + 1).join("/");
      crumbs.append(control(ctx, part, () => go(path)));
    });
    const entries = vfs.list(cwd);
    if (!entries.length) {
      list.append(element("p", "", "This directory has no children."));
      return;
    }
    entries.forEach((file, index) => {
      const row = control(ctx, file.name, () => select(file));
      row.classList.add("file-row");
      row.textContent = "";
      row.append(
        element("span", "", file.name),
        element("small", "", file.type),
      );
      row.dataset.path = file.path;
      row.setAttribute("role", "option");
      row.setAttribute("aria-selected", "false");
      row.tabIndex = index === 0 ? 0 : -1;
      on(ctx, row, "dblclick", () => {
        select(file);
        openSelected();
      });
      on(ctx, row, "keydown", (e) => {
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
          e.preventDefault();
          const target =
            e.key === "Home"
              ? 0
              : e.key === "End"
                ? entries.length - 1
                : Math.max(
                    0,
                    Math.min(
                      entries.length - 1,
                      index + (e.key === "ArrowDown" ? 1 : -1),
                    ),
                  );
          select(entries[target]);
          list.children[target].focus();
        }
        if (e.key === " ") {
          e.preventDefault();
          select(file);
          quickLook();
        }
        if (e.key === "Enter") {
          e.preventDefault();
          select(file);
          openSelected();
        }
      });
      on(ctx, row, "contextmenu", (e) => {
        e.preventDefault();
        e.stopPropagation();
        select(file);
        ctx.context(
          [
            ["Open", openSelected],
            ["Quick look", quickLook],
            ["Copy path", () => actions.run("copy", { path: file.path })],
          ],
          e,
        );
      });
      list.append(row);
    });
    select(entries[0]);
  }
  ctx.activate((options) => {
    if (options.cwd && vfs.get(options.cwd)) go(options.cwd);
  });
  render();
}
