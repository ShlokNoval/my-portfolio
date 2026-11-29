const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");
const baseline = execFileSync("git", ["show", "7c9269e:index.html"], {
  cwd: root,
  encoding: "utf8",
});
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".ico": "image/x-icon",
};
const server = http.createServer((req, res) => {
  const route = decodeURIComponent(
    new URL(req.url, "http://localhost").pathname,
  );
  const file = path.resolve(
    root,
    "." + (route === "/" ? "/index.html" : route),
  );
  if (!file.startsWith(root + path.sep)) {
    res.writeHead(403);
    return res.end();
  }
  try {
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.end(fs.readFileSync(file));
  } catch {
    res.writeHead(404);
    res.end();
  }
});

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  const action = async (p, id, args = {}) =>
    p.evaluate(
      async ({ id, args }) => {
        const { kernel } = await import("./js/os/entry.js");
        await kernel.actions.run(id, args);
      },
      { id, args },
    );
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/email.min.js", (r) => r.abort());
    await p.goto(url);
    await p.waitForSelector(".os-boot-log");
    assert.match(await p.locator(".os-boot-log").innerText(), /1440 × 1000/);
    await p.keyboard.press("Space");
    await p.getByRole("button", { name: "Skip intro", exact: true }).click();
    await p.getByRole("button", { name: "Recruiter", exact: true }).click();
    await p.waitForSelector(
      '.os-window[data-path="~/projects"] .os-window-body[data-app-state="ready"]',
    );
    await p.waitForSelector(".os-window iframe");
    await p.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll(".os-window")].flatMap((n) =>
          n.getAnimations().map((a) => a.finished.catch(() => {})),
        ),
      ),
    );
    assert.equal(await p.locator(".os-window").count(), 2);
    const tiled = await p.locator(".os-window").first().boundingBox();
    await action(p, "tile");
    const floating = await p.locator(".os-window").first().boundingBox();
    assert.notEqual(
      floating.width,
      tiled.width,
      "Tiling toggles to floating geometry",
    );
    await action(p, "tile");
    assert.equal(
      (await p.locator(".os-window").first().boundingBox()).width,
      tiled.width,
    );

    assert.ok(await p.locator(".os-window iframe").isVisible());
    assert.equal(await p.locator(".project-detail").count(), 5);
    await action(p, "open", { path: "~/contact" });
    await p.locator("#contact-name").fill("Test");
    await p.locator("#contact-email").fill("test@example.com");
    await p.locator("#contact-message").fill("OS draft");
    const mail = p.locator('.os-window[data-path="~/contact"]');
    const position = await mail.boundingBox();
    const title = await mail.locator(".os-window-title").boundingBox();
    await p.mouse.move(title.x + 40, title.y + 12);
    await p.mouse.down();
    await p.mouse.move(title.x + 150, title.y + 72, { steps: 5 });
    await p.mouse.up();
    const moved = await mail.boundingBox();
    assert.ok(Math.abs(moved.x - position.x) > 20, "Drag moves window");
    const edge = await mail.locator(".os-resize.se").boundingBox();
    await p.mouse.move(edge.x + 4, edge.y + 4);
    await p.mouse.down();
    await p.mouse.move(edge.x + 80, edge.y + 50, { steps: 5 });
    await p.mouse.up();
    assert.ok((await mail.boundingBox()).width > moved.width, "Resize works");
    await mail.getByRole("button", { name: "Maximize or restore" }).click();
    assert.equal(await mail.getAttribute("data-maximized"), "true");
    await mail.getByRole("button", { name: "Maximize or restore" }).click();
    assert.equal(await mail.getAttribute("data-maximized"), "false");
    await mail.getByRole("button", { name: "Minimize", exact: true }).click();
    await p.waitForTimeout(240);
    assert.ok(await mail.isHidden());
    await p.getByRole("button", { name: "Mail", exact: true }).click();
    assert.ok(await mail.isVisible());
    assert.equal(await p.locator("#contact-message").inputValue(), "OS draft");
    await action(p, "open", { path: "~/contact" });
    assert.equal(
      await p.locator('.os-window[data-path="~/contact"]').count(),
      1,
    );
    await mail.getByRole("button", { name: "Window actions" }).click();
    await p
      .getByRole("menuitem", { name: "Snap top-left", exact: true })
      .click();
    const snapped = await mail.boundingBox();
    assert.ok(Math.abs(snapped.width - (1440 - 68) / 2) < 3);
    await mail.getByRole("button", { name: "Window actions" }).click();
    await p.getByRole("menuitem", { name: "Move to next workspace" }).click();
    assert.ok(await mail.isHidden());
    await p.keyboard.press("Control+Alt+ArrowRight");
    assert.ok(await mail.isVisible());
    await p.keyboard.press("Control+k");
    await p
      .getByRole("searchbox", { name: "Search apps, files and actions" })
      .fill("AgriCredX");
    await p
      .getByRole("searchbox", { name: "Search apps, files and actions" })
      .press("Enter");
    await p.waitForSelector('.os-window[data-path="~/projects/agricredx"]');
    assert.equal(
      await p.locator('.os-window[data-path="~/projects"]').count(),
      0,
      "Overlapping source reader restored first",
    );
    await action(p, "open", { path: "~/about" });
    await p.waitForTimeout(200);
    const focusURL = p.url();
    await p.reload();
    await p.waitForSelector('.os-window[data-path="~/about"]');
    assert.ok(
      (await p.locator(".os-window").count()) >= 3,
      "Restore all saved windows",
    );
    assert.equal(p.url(), focusURL);
    await p.keyboard.press("Control+Alt+o");
    assert.ok(
      await p
        .getByRole("dialog", { name: "Open windows", exact: true })
        .isVisible(),
    );
    await p.keyboard.press("Escape");
    await action(p, "open", { path: "~/contact" });
    await p.locator("#contact-name").fill("Test");
    await p.locator("#contact-email").fill("test@example.com");
    await p.locator("#contact-message").fill("Retained draft");
    await p.locator("#submit-btn").click();
    assert.match(await p.locator("#form-status").innerText(), /unavailable/);
    await p.evaluate(() => {
      window.calls = [];
      window.emailjs = {
        init() {},
        sendForm: (service, template, form) => {
          calls.push({ service, template });
          return new Promise((resolve, reject) => {
            window.resolveSend = resolve;
            window.rejectSend = reject;
          });
        },
      };
    });
    await p.locator("#submit-btn").click();
    await p.evaluate(() =>
      document
        .getElementById("contact-form")
        .dispatchEvent(new Event("submit", { cancelable: true })),
    );
    assert.equal(await p.evaluate(() => calls.length), 1);
    await p.evaluate(() => rejectSend(new Error("test")));
    await p.waitForFunction(
      () => !document.getElementById("submit-btn").disabled,
    );
    assert.equal(
      await p.locator("#contact-message").inputValue(),
      "Retained draft",
    );
    await p.getByRole("button", { name: "Classic view", exact: true }).click();
    assert.equal(await p.locator("html").getAttribute("data-mode"), "classic");
    assert.equal(await p.locator("main #contact-form").count(), 1);
    assert.equal(
      await p.locator("#contact-message").inputValue(),
      "Retained draft",
    );
    assert.equal(await p.locator("main > section").count(), 8);
    assert.equal(await p.locator(".project-detail").count(), 5);
    await p.locator("#classic-os-entry").click();
    await p.waitForSelector("#os-root");
    await action(p, "open", { path: "~/contact" });
    assert.equal(
      await p.locator("#contact-message").inputValue(),
      "Retained draft",
    );
    await p.locator("#submit-btn").click();
    await p.evaluate(() => resolveSend());
    await p.waitForFunction(
      () => !document.getElementById("submit-btn").disabled,
    );
    assert.equal(await p.locator("#contact-message").inputValue(), "");
    const download = p.waitForEvent("download");
    await action(p, "download");
    assert.equal(
      (await download).suggestedFilename(),
      "Shlok-Noval-Resume.pdf",
    );
    await action(p, "open", { path: "~/projects/annada" });
    await p.keyboard.press("F6");
    assert.equal(
      await p.locator(".os-logo").evaluate((e) => e === document.activeElement),
      true,
    );
    await p.getByRole("button", { name: "System menu", exact: true }).click();
    await p
      .getByRole("menuitem", { name: "Switch session", exact: true })
      .click();
    await p.getByRole("button", { name: "Guest", exact: true }).click();
    assert.equal(await p.locator(".os-window").count(), 0);
    const shortcut = p.getByRole("button", { name: "Projects", exact: true });
    const sb = await shortcut.boundingBox();
    await p.mouse.move(sb.x + 30, sb.y + 30);
    await p.mouse.down();
    await p.mouse.move(sb.x + 170, sb.y + 90, { steps: 6 });
    await p.mouse.up();
    assert.ok((await shortcut.boundingBox()).x > sb.x + 50);
    await p.waitForTimeout(200);
    await p.reload();
    await p.waitForSelector(".os-shortcut");
    assert.ok(
      (
        await p
          .getByRole("button", { name: "Projects", exact: true })
          .boundingBox()
      ).x >
        sb.x + 50,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS boot/session, drag/resize/snap, lifecycle, workspaces, search, restore, source mounting, contact states, download, keyboard, icons",
    );
    for (const width of [820, 390, 320]) {
      const q = await browser.newPage({
        viewport: { width, height: 844 },
        reducedMotion: "reduce",
      });
      const qe = [];
      q.on("pageerror", (e) => qe.push(e.message));
      await q.route("**/email.min.js", (r) => r.abort());
      await q.goto(url + "#os?file=~%2Fcontact&workspace=2");
      await q.waitForSelector('.os-window[data-path="~/contact"]');
      assert.equal(
        await q.locator("dialog[open]").count(),
        0,
        "Deep link bypasses intro",
      );
      assert.equal(
        await q.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      const box = await q.locator(".os-window").boundingBox();
      assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
      await q.locator("#contact-message").fill("Resize draft");
      await q.setViewportSize({
        width: width === 320 ? 1440 : 320,
        height: 700,
      });
      assert.equal(
        await q.locator("#contact-message").inputValue(),
        "Resize draft",
      );
      await q
        .getByRole("button", { name: "Classic view", exact: true })
        .click();
      assert.equal(await q.locator("main > section").count(), 8);
      assert.deepEqual(qe, []);
      console.log(
        "PASS " +
          width +
          "px direct URL, viewport clamp, reduced motion, draft and Classic restore",
      );
      await q.close();
    }
    const blocked = await browser.newPage();
    await blocked.addInitScript(() => {
      for (const key of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, key, {
          get() {
            throw new DOMException("Blocked", "SecurityError");
          },
        });
    });
    await blocked.goto(url + "#os?file=~%2Fprojects");
    await blocked.waitForSelector(".os-window");
    await blocked
      .getByRole("button", { name: "Classic view", exact: true })
      .click();
    assert.equal(await blocked.locator(".project-detail:visible").count(), 5);
    console.log("PASS blocked storage");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
