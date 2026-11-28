export function createVFS(content, root = document) {
  const entries = new Map();
  function add(path, type, node, chromeName) {
    const entry = Object.freeze({
      path,
      type,
      handler:
        {
          project: "packages",
          pdf: "documents",
          skill: "modules",
          "skill-category": "modules",
          experience: "changelog",
          award: "changelog",
          leadership: "changelog",
          education: "changelog",
          directory: "files",
        }[type] ??
        {
          "~/contact": "mail",
          "~/about": "about",
          "~/skills": "modules",
          "~/experience": "changelog",
          "~/achievements": "changelog",
          "~/education": "changelog",
        }[path] ??
        "reader",
      node,
      get name() {
        return (
          chromeName ?? content.text(node?.querySelector("h3,h2,h1") ?? node)
        );
      },
      get text() {
        return content.text(node);
      },
      get href() {
        return node?.getAttribute("href") ?? null;
      },
      get tags() {
        return [...(node?.querySelectorAll(".tech-stack span") ?? [])].map(
          (n) => content.text(n),
        );
      },
    });
    entries.set(path, entry);
    return entry;
  }
  add("~", "directory", null, "Home");
  for (const section of root.querySelectorAll("main > section[id]")) {
    add(
      `~/${section.id}`,
      section.id === "projects" ? "directory" : "section",
      section,
    );
  }
  for (const project of root.querySelectorAll(".project-detail[id]")) {
    add(
      `~/projects/${project.id.replace(/^project-/, "")}`,
      "project",
      project,
    );
  }
  let skillIndex = 0;
  for (const category of root.querySelectorAll(".skill-card")) {
    const path = `~/skills/category-${++skillIndex}`;
    add(path, "skill-category", category);
    [...category.querySelectorAll(".skill-pills span")].forEach(
      (skill, index) => add(`${path}/skill-${index + 1}`, "skill", skill),
    );
  }
  for (const [section, selector, type] of [
    ["experience", ".experience-card", "experience"],
    ["achievements", ".awards-list > li", "award"],
    ["achievements", ".leadership-list > li", "leadership"],
    ["education", ".timeline-item", "education"],
  ]) {
    [...root.querySelectorAll(selector)].forEach((node, index) =>
      add(`~/${section}/${type}-${index + 1}`, type, node),
    );
  }
  add("~/documents", "directory", null, "Documents");
  add(
    "~/documents/resume.pdf",
    "pdf",
    root.querySelector("a[download]"),
    "resume.pdf",
  );
  add("~/footer", "section", root.querySelector("footer"));
  function resolve(path, cwd = "~") {
    if (typeof path !== "string" || !path.trim())
      throw new Error("A file path is required");
    const parts = (path.startsWith("~") ? path : `${cwd}/${path}`).split("/");
    const result = [];
    for (const part of parts) {
      if (!part || part === ".") continue;
      if (part === "..") {
        if (result.length > 1) result.pop();
      } else result.push(part);
    }
    return result.join("/");
  }
  return Object.freeze({
    resolve,
    get(path, cwd) {
      return entries.get(resolve(path, cwd));
    },
    list(path = "~") {
      const parent = resolve(path);
      return [...entries.values()].filter(
        (e) => e.path.slice(0, e.path.lastIndexOf("/")) === parent,
      );
    },
    all() {
      return [...entries.values()];
    },
    search(query) {
      const q = String(query).trim().toLocaleLowerCase();
      return [...entries.values()].filter((e) =>
        `${e.name} ${e.path} ${e.text}`.toLocaleLowerCase().includes(q),
      );
    },
  });
}
