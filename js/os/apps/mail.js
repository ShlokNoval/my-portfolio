import {
  element,
  control,
  toolbar,
  linksFrom,
  externalLink,
  restoreAttribute,
} from "./shared.js";
export function mount(ctx) {
  const bar = toolbar(ctx.body);
  bar.append(
    control(ctx, "Copy email", () => ctx.kernel.actions.run("copy"), "copy"),
  );
  ctx.mount(ctx.file.node, ctx.body);
  const panel = element("section", "network-panel");
  panel.append(element("h3", "", "Profile links"));
  const links = element("div", "network-links");
  for (const a of linksFrom(ctx.kernel.vfs.get("~/about").links))
    links.append(externalLink(a));
  panel.append(links);
  ctx.body.append(panel);
  const status = document.getElementById("form-status");
  restoreAttribute(ctx, status, "hidden", "");
  const honest = element("p", "form-status");
  honest.setAttribute("role", "status");
  status.after(honest);
  ctx.cleanup(() => honest.remove());
  let last = "";
  const update = () => {
    const accepted = status.classList.contains("success");
    honest.textContent = accepted
      ? "Message accepted by the email service. Inbox delivery is not confirmed."
      : status.textContent;
    honest.className = status.className;
    if (accepted && last !== status.textContent)
      ctx.notify("Message accepted by the email service.");
    last = accepted ? status.textContent : "";
  };
  const observer = new MutationObserver(update);
  observer.observe(status, {
    attributes: true,
    childList: true,
    subtree: true,
  });
  update();
  ctx.cleanup(() => observer.disconnect());
}
