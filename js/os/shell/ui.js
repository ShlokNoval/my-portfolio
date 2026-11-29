export function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
export function icon(name) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("viewBox", "0 0 24 24");
  const use = document.createElementNS(svg.namespaceURI, "use");
  use.setAttribute("href", `assets/icons.svg#${name}`);
  svg.append(use);
  return svg;
}
export function button(label, action, glyph) {
  const b = element("button", "os-button");
  b.type = "button";
  b.setAttribute("aria-label", label);
  b.title = label;
  if (glyph) b.append(icon(glyph));
  else b.textContent = label;
  b.addEventListener("click", action);
  return b;
}
export const focusable = (root) =>
  [
    ...root.querySelectorAll(
      'button:not(:disabled),a[href],input,textarea,select,summary,[tabindex="0"]',
    ),
  ].filter((n) => n.getClientRects().length && !n.closest("[inert]"));
export function containFocus(event, root, escapeTarget) {
  if (event.key === "F6") {
    event.preventDefault();
    escapeTarget?.focus();
    return;
  }
  if (event.key !== "Tab") return;
  const items = focusable(root);
  if (!items.length) {
    event.preventDefault();
    root.focus();
    return;
  }
  if (document.activeElement === root) {
    event.preventDefault();
    (event.shiftKey ? items.at(-1) : items[0]).focus();
  } else if (event.shiftKey && document.activeElement === items[0]) {
    event.preventDefault();
    items.at(-1).focus();
  } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
    event.preventDefault();
    items[0].focus();
  }
}
