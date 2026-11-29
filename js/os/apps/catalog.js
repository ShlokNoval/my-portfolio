export const programs = Object.freeze([
  { path: "@terminal", name: "Terminal", handler: "terminal" },
  { path: "@monitor", name: "System Monitor", handler: "monitor" },
  { path: "@settings", name: "Settings", handler: "settings" },
]);
const loaders = {
  home: "./home.js",
  files: "./files.js",
  terminal: "./terminal.js",
  packages: "./packages.js",
  modules: "./modules.js",
  changelog: "./changelog.js",
  documents: "./documents.js",
  mail: "./mail.js",
  monitor: "./monitor.js",
  settings: "./settings.js",
  reader: "./reader.js",
  about: "./reader.js",
};
export function handlerFor(file) {
  return file.path === "~/home"
    ? "home"
    : file.path === "~/projects"
      ? "packages"
      : file.handler;
}
export function loadApp(file, retry = "") {
  const modulePath = loaders[handlerFor(file)] ?? loaders.reader;
  return import(
    modulePath + (retry ? "?retry=" + encodeURIComponent(retry) : "")
  );
}
