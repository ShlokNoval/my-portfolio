import { createPresentation } from "./kernel/presentation.js";
import { createContentSource } from "./kernel/content.js";
import { createVFS } from "./kernel/vfs.js";
import { createProcessManager } from "./kernel/processes.js";
import { createActionRegistry } from "./kernel/actions.js";
import { createStorage } from "./kernel/storage.js";

const content = createContentSource();
const vfs = createVFS(content);
const presentation = createPresentation(content, vfs);
const processes = createProcessManager();
const actions = createActionRegistry();
const storage = createStorage();
let shell = null;
let modeRevision = 0;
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
  run: ({ path, ...options }) =>
    shell ? shell.open(path, options) : openClassic(path),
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
    storage.write({ ...storage.read(), theme });
    updateThemeButton();
    window.dispatchEvent(new Event("os-preferences"));
    return theme;
  },
});
async function setMode(value, { startup = false } = {}) {
  if (!["classic", "os"].includes(value)) throw new Error("Unknown view mode");
  const revision = ++modeRevision;
  if (value === "classic") {
    shell?.destroy();
    shell = null;
    content.restoreAll();
    document.documentElement.dataset.mode = "classic";
    const url = new URL(location.href);
    url.searchParams.set("view", "classic");
    if (url.hash.startsWith("#os?")) url.hash = "main";
    history.replaceState(null, "", url);
    document.getElementById("classic-os-entry").focus();
    return value;
  }
  if (shell) return value;
  try {
    const { createShell } = await import("./shell/shell.js");
    if (revision !== modeRevision) return;
    document.documentElement.dataset.mode = "os";
    if (!startup) {
      const url = new URL(location.href);
      url.searchParams.delete("view");
      url.hash = "";
      history.replaceState(null, "", url);
    }
    document.dispatchEvent(new Event("shlokos-ready"));
    shell = createShell(kernel, { preferences: storage });
    return value;
  } catch (error) {
    content.restoreAll();
    document.getElementById("os-root")?.remove();
    document.documentElement.dataset.mode = "classic";
    document.getElementById("os-start-status").textContent =
      "The desktop could not start. Classic view is available.";
    return "classic";
  }
}
actions.register({
  id: "mode",
  label: "Classic view",
  run: ({ value = "classic" }) => setMode(value),
});
actions.register({
  id: "launcher",
  label: "Search everything",
  run: () => shell?.showPalette(),
});
actions.register({
  id: "session",
  label: "Switch session",
  run: () => shell?.showSessions(),
});
actions.register({
  id: "tasks",
  label: "Open windows",
  run: () => shell?.showTasks(),
});
actions.register({
  id: "tile",
  label: "Arrange windows",
  run: () => shell?.tile(),
});
actions.register({
  id: "workspace",
  label: "Next desktop",
  run: () => shell?.switchWorkspace(shell.manager.workspace + 1),
});
actions.register({
  id: "copy",
  label: "Copy email",
  run: async ({ path, text } = {}) => {
    const value =
      typeof text === "string"
        ? text
        : path
          ? vfs.get(path)?.path
          : document
              .querySelector('a[href^="mailto:"]')
              .getAttribute("href")
              .slice(7);
    if (typeof value !== "string") throw new Error("File not found");
    if (!navigator.clipboard?.writeText)
      throw new Error("Clipboard unavailable; select the text to copy it");
    await navigator.clipboard.writeText(value);
    shell?.notify(
      path
        ? "Path copied"
        : typeof text === "string"
          ? "Output copied"
          : "Email copied",
    );
    return value;
  },
});
actions.register({
  id: "process",
  label: "End process",
  run: ({ pid, operation = "kill" }) => {
    if (!shell) throw new Error("Desktop is unavailable");
    const names = { kill: "close", focus: "focus", minimize: "minimize" };
    if (!names[operation]) throw new Error("Unknown process action");
    if (!processes.list().some((p) => p.pid === pid))
      throw new Error("Process is not running");
    shell.manager[names[operation]](pid);
  },
});
actions.register({
  id: "shortcuts",
  label: "Keyboard shortcuts",
  run: () => shell?.help(),
});
actions.register({
  id: "intro",
  label: "Replay boot",
  run: () => shell?.replayBoot(),
});
actions.register({
  id: "power-intro",
  label: "Replay power-on tour",
  run: () => shell?.replayPower(),
});
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
function applyMotion() {
  document.documentElement.dataset.motion =
    reduced.matches || storage.read().motion === "reduced"
      ? "reduced"
      : "standard";
}
reduced.addEventListener("change", applyMotion);
applyMotion();
actions.register({
  id: "motion",
  label: "Motion preference",
  run: ({ value = "system" } = {}) => {
    if (!["system", "reduced"].includes(value))
      throw new Error("Unknown motion preference");
    storage.write({ ...storage.read(), motion: value });
    applyMotion();
    window.dispatchEvent(new Event("os-preferences"));
    return value;
  },
});
actions.register({
  id: "wallpaper",
  label: "Wallpaper preference",
  run: ({ value = "tracker" } = {}) => {
    if (!["tracker", "oscilloscope", "plain"].includes(value))
      throw new Error("Unknown wallpaper");
    storage.write({ ...storage.read(), wallpaper: value });
    window.dispatchEvent(new Event("os-preferences"));
    return value;
  },
});
actions.register({
  id: "sound",
  label: "Sound preference",
  run: ({ value = "off" } = {}) => {
    if (!["off", "on"].includes(value))
      throw new Error("Unknown sound preference");
    storage.write({ ...storage.read(), sound: value });
    window.dispatchEvent(new Event("os-preferences"));
    return value;
  },
});
let audio = null;
document.addEventListener("click", async (event) => {
  if (
    !event.isTrusted ||
    storage.read().sound !== "on" ||
    !event.target.closest("button") ||
    document.documentElement.dataset.mode !== "os"
  )
    return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    await audio.resume();
    const oscillator = audio.createOscillator(),
      gain = audio.createGain();
    oscillator.frequency.value = 520;
    gain.gain.setValueAtTime(0.018, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.035);
    oscillator.connect(gain);
    gain.connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime + 0.04);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
    };
  } catch {}
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) audio?.suspend().catch(() => {});
});
actions.register({
  id: "download",
  label: "Download resume",
  run: () => {
    vfs.get("~/documents/resume.pdf").node.click();
    shell?.notify("Download requested");
    return "Download requested";
  },
});
// Public module interface for later shell/apps; it contains references, not duplicated content.
export const kernel = Object.freeze({
  content,
  vfs,
  processes,
  actions,
  presentation,
});
function resolveFragment() {
  if (shell || location.hash.startsWith("#os?")) return;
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

const osButton = document.getElementById("classic-os-entry");
osButton.hidden = false;
osButton.addEventListener("click", () => actions.run("mode", { value: "os" }));
if (new URL(location.href).searchParams.get("view") === "classic")
  resolveFragment();
else
  setMode("os", { startup: true }).finally(() =>
    document.dispatchEvent(new Event("shlokos-ready")),
  );
