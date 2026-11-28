import { element, button } from "../shell/ui.js";
export { element };
export function control(ctx, label, run, glyph) {
  return button(label, ctx.guard(run), glyph);
}
export function toolbar(body) {
  const bar = element("div", "app-toolbar");
  body.append(bar);
  return bar;
}
export function source(ctx, node = ctx.file.node) {
  ctx.mount(node, ctx.body);
}
export function on(ctx, node, event, handler) {
  const wrapped = ctx.guard(handler);
  node.addEventListener(event, wrapped);
  ctx.cleanup(() => node.removeEventListener(event, wrapped));
}
export function restoreAttribute(ctx, node, name, value) {
  const old = node.getAttribute(name);
  if (value === null) node.removeAttribute(name);
  else node.setAttribute(name, value);
  ctx.cleanup(() => {
    if (old === null) node.removeAttribute(name);
    else node.setAttribute(name, old);
  });
}
export function linksFrom(nodes) {
  const seen = new Set();
  return nodes.filter((a) => {
    const href = a.getAttribute("href");
    if (seen.has(href)) return false;
    seen.add(href);
    return true;
  });
}
export function externalLink(source, label) {
  const a = element("a", "os-button", label ?? source.textContent.trim());
  a.href = source.getAttribute("href");
  if (source.target) a.target = source.target;
  if (source.rel) a.rel = source.rel;
  if (source.hasAttribute("download")) a.download = source.download;
  return a;
}
export function formatBytes(n) {
  return Number.isFinite(n) ? (n / 1048576).toFixed(1) + " MiB" : "Unavailable";
}
