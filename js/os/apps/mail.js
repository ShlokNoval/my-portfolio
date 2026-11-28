import {
  element,
  control,
  toolbar,
  linksFrom,
  externalLink,
} from "./shared.js";
export function mount(ctx) {
  const bar = toolbar(ctx.body);
  bar.append(
    control(ctx, "Copy email", () => ctx.kernel.actions.run("copy"), "copy"),
  );
  ctx.mount(ctx.file.node, ctx.body);
  const panel = element("section", "network-panel");
  panel.append(element("h3", "", "Network"));
  const links = element("div", "network-links");
  for (const a of linksFrom(ctx.kernel.vfs.get("~/about").links))
    links.append(externalLink(a));
  panel.append(links);
  ctx.body.append(panel);
  const status = document.getElementById("form-status");
  let last = "";
  const observer = new MutationObserver(() => {
    if (status.classList.contains("success") && status.textContent !== last) {
      last = status.textContent;
      ctx.notify(status.textContent);
    } else if (!status.classList.contains("success")) last = "";
  });
  observer.observe(status, {
    attributes: true,
    childList: true,
    subtree: true,
  });
  ctx.cleanup(() => observer.disconnect());
}
