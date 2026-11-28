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
  async function open(p, path, options = {}) {
    await action(p, "open", { path, ...options });
    const locator = p.locator(`.os-window[data-path="${path}"]`);
    await locator.locator('[data-app-state="ready"]').waitFor();
    return locator;
  }
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    const errors = [],
      requests = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => requests.push(r.url()));
    await p.route("**/email.min.js", (r) => r.abort());
    await p.goto(url + "#os?file=@terminal");
    await p.waitForSelector(".terminal-prompt");
    assert.ok(requests.some((u) => u.endsWith("/apps/terminal.js")));
    assert.ok(
      !requests.some((u) => u.endsWith("/apps/monitor.js")),
      "Apps lazy load",
    );
    async function command(line) {
      const w = await open(p, "@terminal");
      const input = w.getByRole("textbox", { name: "Terminal command" });
      await input.fill(line);
      await input.press("Enter");
      await p.waitForTimeout(35);
      return w.locator(".terminal-output").innerText();
    }
    assert.match(await command("pwd"), /~\/projects/);
    assert.match(await command("ls"), /annada/);
    assert.match(await command("cat annada"), /18\+ regional languages/);
    await command("cd ..");
    assert.match(await command("pwd"), /~ >/);
    assert.match(await command("tree ~/skills"), /category-9/);
    assert.match(
      await command("grep Flutter ~/projects/annada"),
      /Farmers Assistant/,
    );
    assert.match(await command("find ~/projects aegis"), /~\/projects\/aegis/);
    assert.match(await command("whoami"), /fourth-year/);
    assert.match(await command("neofetch"), /Viewport: 1440/);
    assert.match(await command("man cat"), /cat <path>/);
    assert.match(await command("help"), /history -/);
    assert.match(await command("unknown-command"), /Unknown command/);
    assert.match(await command('echo "two words"'), /two words/);
    assert.match(await command('echo "unfinished'), /Close the quoted/);
    await command('echo "<img src=x onerror=alert(1)>"');
    assert.equal(
      await p.locator(".terminal-output img").count(),
      0,
      "Terminal output is escaped",
    );
    await command("echo https://github.com/ShlokNoval");
    assert.equal(
      await p
        .locator(
          '.terminal-output .terminal-line:last-child a[href="https://github.com/ShlokNoval"]',
        )
        .count(),
      1,
    );
    await command("theme ink");
    assert.equal(await p.locator("html").getAttribute("data-theme"), "ink");
    await command("theme paper");
    const ti = p.getByRole("textbox", { name: "Terminal command" });
    await ti.fill("wh");
    await ti.press("Tab");
    assert.equal(await ti.inputValue(), "whoami");
    await ti.fill("cd ~/proj");
    await ti.press("Tab");
    assert.equal(await ti.inputValue(), "cd ~/projects/");
    await ti.fill("");
    await ti.press("ArrowUp");
    assert.equal(await ti.inputValue(), "theme paper");
    await ti.press("ArrowDown");
    assert.equal(await ti.inputValue(), "");
    assert.match(await command("history"), /theme ink/);
    await command("clear");
    assert.equal(await p.locator(".terminal-output").innerText(), "");
    await command("open @settings");
    await p.waitForSelector(
      '.os-window[data-path="@settings"] [data-app-state="ready"]',
    );
    await command("open ~/projects/annada");
    await p.waitForSelector(
      '.os-window[data-path="~/projects/annada"] [data-app-state="ready"]',
    );
    const parentText = await p.evaluate(async () => {
      const { kernel } = await import("./js/os/entry.js");
      return kernel.vfs.get("~/projects").text;
    });
    assert.match(
      parentText,
      /18\+ regional languages/,
      "Parent content remains complete while child is mounted",
    );
    await command("contact");
    await p.waitForSelector(".network-panel");
    const dl = p.waitForEvent("download");
    await command("resume");
    assert.equal((await dl).suggestedFilename(), "Shlok-Noval-Resume.pdf");
    console.log(
      "PASS terminal commands, parsing, completion/history, safe output, VFS consistency and shared actions",
    );
    let files = await open(p, "@files/projects");
    assert.equal(await files.getByRole("option").count(), 5);
    await files.getByRole("option").first().focus();
    await p.keyboard.press("Space");
    assert.match(
      await p
        .getByRole("dialog", { name: "Quick look", exact: true })
        .innerText(),
      /18\+ regional languages/,
    );
    await p.keyboard.press("Escape");
    await files.getByRole("button", { name: "Grid view", exact: true }).click();
    assert.equal(
      await files.locator(".files-list").getAttribute("data-layout"),
      "grid",
    );
    await files
      .getByRole("button", { name: "Parent directory", exact: true })
      .click();
    assert.ok((await files.getByRole("option").count()) >= 8);
    await files.getByRole("button", { name: "Back", exact: true }).click();
    assert.equal(await files.getByRole("option").count(), 5);
    await files.getByRole("button", { name: "Forward", exact: true }).click();
    await files.getByRole("treeitem").first().focus();
    await p.keyboard.press("ArrowRight");
    assert.equal(
      await files.getByRole("treeitem").first().getAttribute("aria-expanded"),
      "true",
    );
    await p.keyboard.press("ArrowRight");
    assert.notEqual(
      await p.evaluate(() => document.activeElement.getAttribute("aria-level")),
      "1",
    );
    await files.getByRole("button", { name: "Back", exact: true }).click();
    await files.getByRole("option").first().focus();
    await p.keyboard.press("Enter");
    await p.waitForSelector(
      '.os-window[data-path="~/projects/annada"] [data-app-state="ready"]',
    );
    console.log(
      "PASS Files navigation, breadcrumbs/history, list/grid, keyboard tree and quick look",
    );
    let packages = await open(p, "~/projects");
    await packages.locator(".package-filter-group summary").click();
    await packages
      .getByRole("button", { name: "Flutter", exact: true })
      .click();
    assert.equal(await packages.locator(".project-detail:visible").count(), 1);
    assert.match(
      await packages.locator(".project-detail:visible").innerText(),
      /Annada/,
    );
    await packages
      .getByRole("button", { name: "Open package", exact: true })
      .first()
      .click();
    let detail = p.locator('.os-window[data-path="~/projects/annada"]');
    await detail.locator('[data-app-state="ready"]').waitFor();
    assert.equal(
      await detail
        .getByRole("link", { name: "Source", exact: true })
        .getAttribute("href"),
      "https://github.com/ShlokNoval/Annada",
    );
    assert.equal(
      await detail.getByRole("link", { name: "Run", exact: true }).count(),
      0,
    );
    await detail
      .getByRole("button", { name: "Filter packages by Firebase", exact: true })
      .click();
    packages = p.locator('.os-window[data-path="~/projects"]');
    await packages.locator('[data-app-state="ready"]').waitFor();
    assert.equal(await packages.locator(".project-detail:visible").count(), 1);
    await packages
      .getByRole("button", { name: "All technologies", exact: true })
      .click();
    await packages
      .getByRole("searchbox", { name: "Filter packages by name or technology" })
      .fill("AEGIS");
    assert.equal(await packages.locator(".project-detail:visible").count(), 1);
    const modules = await open(p, "~/skills");
    assert.equal(await modules.locator(".skill-pills span").count(), 56);
    await modules
      .getByRole("combobox", { name: "Module category" })
      .selectOption("~/skills/category-9");
    assert.equal(await modules.locator(".skill-card").count(), 9);
    const achievements = await open(p, "~/achievements");
    assert.equal(await achievements.locator(".awards-list > li").count(), 19);
    await achievements.locator(".achievement-more summary").click();
    await achievements.locator(".leadership summary").click();
    assert.equal(
      await achievements.locator(".leadership-list > li:visible").count(),
      7,
    );
    await achievements
      .getByRole("button", { name: "Education", exact: true })
      .click();
    await p.waitForSelector(
      '.os-window[data-path="~/education"] [data-app-state="ready"]',
    );
    assert.equal(
      await p
        .locator('.os-window[data-path="~/education"] .timeline-item')
        .count(),
      3,
    );
    console.log(
      "PASS Packages filters/source links, Modules and Changelog content",
    );
    let mail = await open(p, "~/contact");
    assert.equal(await mail.locator(".network-links a").count(), 5);
    await p.evaluate(() => {
      window.copied = "";
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: async (text) => {
            window.copied = text;
          },
        },
      });
    });
    await mail.getByRole("button", { name: "Copy email", exact: true }).click();
    assert.equal(await p.evaluate(() => copied), "shloktechnical@gmail.com");
    await mail.locator("#contact-name").fill("Test");
    await mail.locator("#contact-email").fill("test@example.com");
    await mail.locator("#contact-message").fill("Draft survives apps");
    await mail.locator("#submit-btn").click();
    assert.match(await mail.locator("#form-status").innerText(), /unavailable/);
    await p.evaluate(() => {
      window.calls = [];
      window.emailjs = {
        init() {},
        sendForm: (service, template, form) => {
          calls.push({
            service,
            template,
            fields: [...new FormData(form).keys()],
          });
          return new Promise((resolve, reject) => {
            window.resolveSend = resolve;
            window.rejectSend = reject;
          });
        },
      };
    });
    await mail.locator("#submit-btn").click();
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
      await mail.locator("#contact-message").inputValue(),
      "Draft survives apps",
    );
    await mail.locator("#submit-btn").click();
    await p.evaluate(() => resolveSend());
    await p.waitForFunction(
      () => !document.getElementById("submit-btn").disabled,
    );
    assert.match(
      await p.locator(".os-notice").innerText(),
      /Message sent successfully/,
    );
    assert.equal(await mail.locator("#contact-message").inputValue(), "");
    const docs = await open(p, "~/documents/resume.pdf");
    assert.equal(
      await docs.locator("iframe").getAttribute("src"),
      "assets/shlok-noval-resume.pdf#view=FitH",
    );
    const download = p.waitForEvent("download");
    await docs.getByRole("button", { name: "Download resume" }).click();
    assert.equal(
      (await download).suggestedFilename(),
      "Shlok-Noval-Resume.pdf",
    );
    console.log(
      "PASS Mail network/copy, pending/duplicate/failure/retry/success, truthful notification and Documents",
    );
    const monitor = await open(p, "@monitor");
    await p.waitForFunction(() =>
      document.querySelector(".system-stats")?.textContent.includes("fps"),
    );
    assert.match(
      await monitor.locator(".system-stats").innerText(),
      /1440 × 1000/,
    );
    assert.match(await monitor.locator(".system-stats").innerText(), /fps/);
    assert.ok((await monitor.locator(".process-row").count()) > 2);
    const terminalPid = await p.evaluate(async () => {
      const { kernel } = await import("./js/os/entry.js");
      return kernel.processes.list().find((p) => p.path === "@terminal").pid;
    });
    await monitor
      .getByRole("button", { name: "End process " + terminalPid, exact: true })
      .click();
    await p.waitForTimeout(250);
    assert.equal(
      await p.locator('.os-window[data-path="@terminal"]').count(),
      0,
    );
    const settings = await open(p, "@settings");
    await settings
      .getByRole("combobox", { name: "Theme", exact: true })
      .selectOption("ink");
    assert.equal(await p.locator("html").getAttribute("data-theme"), "ink");
    await settings
      .getByRole("combobox", { name: "Motion", exact: true })
      .selectOption("reduced");
    assert.equal(
      await p.locator("html").getAttribute("data-motion"),
      "reduced",
    );
    await settings
      .getByRole("combobox", { name: "Motion", exact: true })
      .selectOption("system");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForFunction(
      () => document.documentElement.dataset.motion === "reduced",
    );
    assert.equal(
      await p.locator("html").getAttribute("data-motion"),
      "reduced",
    );
    assert.equal(
      await settings
        .getByRole("combobox", { name: "Sound", exact: true })
        .inputValue(),
      "off",
    );
    await settings
      .getByRole("combobox", { name: "Sound", exact: true })
      .selectOption("on");
    assert.equal(
      await p.evaluate(
        () => JSON.parse(localStorage.getItem("shlokos:v1:preferences")).sound,
      ),
      "on",
    );
    await settings
      .getByRole("combobox", { name: "Sound", exact: true })
      .selectOption("off");
    await settings
      .getByRole("button", { name: "Keyboard shortcuts", exact: true })
      .click();
    assert.ok(
      await p
        .getByRole("dialog", { name: "Keyboard shortcuts", exact: true })
        .isVisible(),
    );
    await p.keyboard.press("Escape");
    await settings.getByRole("button", { name: "Replay boot" }).click();
    assert.ok(await p.locator(".os-boot-log").isVisible());
    await p.keyboard.press("Space");
    console.log(
      "PASS real System Monitor/process termination and Settings/theme/motion/sound/replay",
    );
    await action(p, "mode", { value: "classic" });
    const parity = await p.evaluate((old) => {
      const previous = new DOMParser().parseFromString(old, "text/html");
      function snapshot(doc) {
        const main = doc.querySelector("main").cloneNode(true);
        main
          .querySelectorAll("noscript,#form-status")
          .forEach((n) => n.remove());
        return {
          text: main.textContent.replace(/\s+/g, " ").trim(),
          links: [...main.querySelectorAll("a")].map((a) => [
            a.getAttribute("href"),
            a.textContent.trim(),
          ]),
          projects: [...main.querySelectorAll(".project-detail")].map((n) => [
            n.id,
            n.hidden,
          ]),
          skills: [...main.querySelectorAll(".tech-stack span")].map((n) => [
            n.textContent,
            n.getAttribute("role"),
            n.getAttribute("tabindex"),
          ]),
        };
      }
      return [snapshot(previous), snapshot(document)];
    }, baseline);
    assert.deepEqual(parity[0], parity[1]);
    assert.equal(await p.locator("#contact-form").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      "PASS full live Classic restoration after all apps, no duplicate forms and no JS errors",
    );
    // Missing browser measurements must stay honest; unknown capability does not invent values.
    const metrics = await p.evaluate(async () => {
      Object.defineProperty(navigator, "connection", {
        value: undefined,
        configurable: true,
      });
      return (await import("./js/os/kernel/metrics.js")).metrics();
    });
    assert.equal(metrics["Network type (browser-reported)"], "Unavailable");
    for (const width of [390, 320]) {
      const q = await browser.newPage({ viewport: { width, height: 844 } });
      await q.route("**/email.min.js", (r) => r.abort());
      await q.goto(url + "#os?file=@files/projects");
      await q.waitForSelector(".files-layout");
      for (const path of [
        "~/projects",
        "@terminal",
        "~/contact",
        "@settings",
        "@monitor",
      ]) {
        const app = await open(q, path);
        assert.equal(
          await q.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
        assert.ok(
          await app
            .locator(".os-window-body")
            .evaluate((n) => n.scrollWidth <= n.clientWidth + 2),
          path + " content overflow",
        );
      }
      await action(q, "mode", { value: "classic" });
      assert.equal(await q.locator(".project-detail:visible").count(), 5);
      console.log("PASS " + width + "px app layouts and Classic restoration");
      await q.close();
    }
    const fault = await browser.newPage();
    await fault.route("**/apps/packages.js", (r) => r.abort());
    await fault.goto(url + "#os?file=~/projects");
    await fault.waitForSelector('[data-app-state="error"]');
    assert.equal(await fault.locator("main .project-detail").count(), 5);
    await fault.unroute("**/apps/packages.js");
    await fault.getByRole("button", { name: "Retry app", exact: true }).click();
    await fault.waitForSelector(
      '.os-window[data-path="~/projects"] [data-app-state="ready"]',
    );
    await fault
      .getByRole("button", { name: "Classic view", exact: true })
      .last()
      .click();
    assert.equal(await fault.locator(".project-detail:visible").count(), 5);
    console.log(
      "PASS app-load error boundary, retry and restored source content",
    );
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
