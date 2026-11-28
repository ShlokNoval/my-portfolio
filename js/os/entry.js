import { createContentSource } from "./kernel/content.js";
import { createVFS } from "./kernel/vfs.js";
import { createProcessManager } from "./kernel/processes.js";
import { createActionRegistry } from "./kernel/actions.js";
import { createStorage } from "./kernel/storage.js";

const content = createContentSource();
const vfs = createVFS(content);
const processes = createProcessManager();
const actions = createActionRegistry();
const storage = createStorage();
let theme = storage.read().theme === "ink" ? "ink" : "paper";
document.documentElement.dataset.theme = theme;
function reveal(node) {
  for (let parent = node.parentElement; parent; parent = parent.parentElement) {
    if (parent.tagName === "DETAILS") parent.open = true;
  }
  node.scrollIntoView({ block: "start" });
  if (!node.hasAttribute("tabindex")) node.setAttribute("tabindex", "-1");
  node.focus({ preventScroll: true });
}
function openClassic(path) {
  const file = vfs.get(path);
  if (!file) throw new Error("File not found");
  if (file.type === "pdf") {
    file.node.click();
    return file;
  }
  const node = file.node ?? document.getElementById("main");
  content.restoreAll();
  const anchor = node.id || node.closest("section[id]")?.id || "main";
  if (location.hash !== `#${anchor}`) location.hash = anchor;
  reveal(node);
  return file;
}
actions.register({
  id: "open",
  label: "Open file",
  run: ({ path }) => openClassic(path),
});
actions.register({
  id: "search",
  label: "Search content",
  run: ({ query = "" }) => vfs.search(query),
});
actions.register({
  id: "theme",
  label: "Switch theme",
  run: ({ value } = {}) => {
    const next = value ?? (theme === "ink" ? "paper" : "ink");
    if (!["ink", "paper"].includes(next)) throw new Error("Unknown theme");
    theme = next;
    document.documentElement.dataset.theme = theme;
    storage.write({ theme });
    updateThemeButton();
    return theme;
  },
});
actions.register({
  id: "mode",
  label: "Classic view",
  run: ({ value = "classic" }) => {
    if (value !== "classic")
      throw new Error("OS mode is not available in Phase 1");
    content.restoreAll();
    document.documentElement.dataset.mode = "classic";
    return value;
  },
});
actions.register({
  id: "copy",
  label: "Copy email",
  run: async () => {
    const email = document
      .querySelector('a[href^="mailto:"]')
      .getAttribute("href")
      .slice(7);
    if (!navigator.clipboard?.writeText)
      throw new Error(
        "Clipboard unavailable; select the email link to copy it",
      );
    await navigator.clipboard.writeText(email);
    return email;
  },
});
actions.register({
  id: "download",
  label: "Download resume",
  run: () => {
    vfs.get("~/documents/resume.pdf").node.click();
    return "Download requested";
  },
});
// Public module interface for later shell/apps; it contains references, not duplicated content.
export const kernel = Object.freeze({ content, vfs, processes, actions });
function resolveFragment() {
  let id;
  try {
    id = decodeURIComponent(location.hash.slice(1));
  } catch {
    return;
  }
  if (id.startsWith("project-") && !document.getElementById(id)) {
    history.replaceState(null, "", "#projects");
    id = "projects";
  }
  const target = document.getElementById(id);
  if (target) reveal(target);
}
window.addEventListener("hashchange", resolveFragment);
resolveFragment();

const themeButton = document.getElementById("theme-preview");
function updateThemeButton() {
  if (!themeButton) return;
  const next = theme === "ink" ? "Paper" : "Ink";
  themeButton.textContent = next;
  themeButton.setAttribute("aria-label", `Use ${next} theme`);
}
themeButton.hidden = false;
updateThemeButton();
themeButton.addEventListener("click", () => actions.run("theme"));
