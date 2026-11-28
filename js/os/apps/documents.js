import { element, control, toolbar } from "./shared.js";
export function mount(ctx) {
  const file = ctx.kernel.vfs.get("~/documents/resume.pdf");
  const bar = toolbar(ctx.body);
  bar.append(
    control(
      ctx,
      "Download resume",
      () => ctx.kernel.actions.run("download"),
      "download",
    ),
  );
  const open = element("a", "os-button", "Open PDF in a new tab");
  open.href = file.href;
  open.target = "_blank";
  open.rel = "noopener noreferrer";
  bar.append(open);
  ctx.body.append(
    element(
      "p",
      "app-note",
      "If the embedded viewer is unavailable, open or download the PDF.",
    ),
  );
  const iframe = element("iframe", "resume-viewer");
  iframe.title = file.name;
  iframe.src = file.href + "#view=FitH";
  ctx.body.append(iframe);
}
