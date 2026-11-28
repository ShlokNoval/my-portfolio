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
  const url = "http://127.0.0.1:" + server.address().port + "/?view=classic";
  const browser = await chromium.launch({
    channel: process.env.BROWSER_CHANNEL || "msedge",
    headless: true,
  });
  try {
    for (const width of [1440, 820, 390, 320]) {
      const p = await browser.newPage({ viewport: { width, height: 1000 } });
      const errors = [],
        failed = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.url().startsWith(url) && r.status() >= 400) failed.push(r.url());
      });
      await p.route("https://**/*", (r) => r.abort());
      await p.goto(url);
      const parity = await p.evaluate(async (old) => {
        const previous = new DOMParser().parseFromString(old, "text/html");
        const snapshot = (doc) => ({
          text: doc
            .querySelector("main")
            .textContent.replace(/\s+/g, " ")
            .trim(),
          ids: [...doc.querySelectorAll("main [id]")].map((n) => n.id),
          links: [...doc.querySelectorAll("main a,.masthead a")].map((n) => [
            n.getAttribute("href"),
            n.getAttribute("download"),
            n.textContent.trim(),
          ]),
          images: [...doc.querySelectorAll("main img")].map((n) => n.outerHTML),
          fields: [...doc.querySelectorAll("input,textarea")].map((n) => [
            n.id,
            n.name,
            n.type,
            n.required,
          ]),
          meta: [...doc.querySelectorAll("meta")].map((n) => n.outerHTML),
          json: doc.querySelector('[type="application/ld+json"]').textContent,
        });
        const current = new DOMParser().parseFromString(
          await (await fetch("index.html")).text(),
          "text/html",
        );
        return [snapshot(previous), snapshot(current)];
      }, baseline);
      assert.deepEqual(parity[0], parity[1]);
      assert.equal(await p.locator("canvas").count(), 0);
      assert.equal(await p.locator(".project-detail:visible").count(), 5);
      for (const id of [
        "home",
        "projects",
        "about",
        "experience",
        "achievements",
        "education",
        "skills",
        "contact",
      ]) {
        await p.goto(url + "#" + id);
        assert.equal(
          await p.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
        );
      }
      await p.evaluate(async () => {
        const { kernel: k } = await import("./js/os/entry.js");
        const assert = (condition, msg) => {
          if (!condition) throw new Error(msg);
        };
        assert(
          k.vfs.get("~/projects/annada").node ===
            document.getElementById("project-annada"),
          "VFS source reference",
        );
        assert(
          k.vfs.get("~/projects/annada").handler === "packages",
          "Project handler",
        );
        assert(k.vfs.list("~/projects").length === 5, "VFS project count");
        assert(
          k.vfs.all().filter((f) => f.type === "skill").length === 56,
          "VFS skill count",
        );
        assert(
          k.vfs.resolve("../annada", "~/projects/aegis") ===
            "~/projects/annada",
          "Relative paths",
        );
        assert(
          k.actions.run("search", { query: "Annada" }).length > 0,
          "Search",
        );
        const process = k.processes.open({
          path: "~/projects/annada",
          title: k.vfs.get("~/projects/annada").name,
          app: "packages",
        });
        k.processes.minimize(process.pid);
        assert(k.processes.list()[0].state === "minimized", "Minimize");
        assert(
          k.processes.open({
            path: process.path,
            title: process.title,
            app: "packages",
          }).pid === process.pid,
          "One instance",
        );
        k.processes.move(process.pid, 3);
        assert(k.processes.list()[0].workspace === 3, "Workspace");
        k.processes.kill(process.pid);
        assert(k.processes.list().length === 0, "Kill");
        let duplicate = false;
        try {
          k.actions.register({ id: "open", label: "Duplicate", run() {} });
        } catch {
          duplicate = true;
        }
        assert(duplicate, "Duplicate action guard");
        k.actions.run("theme", { value: "ink" });
        assert(document.documentElement.dataset.theme === "ink", "Ink theme");
        k.actions.run("theme", { value: "paper" });
        const node = document.getElementById("contact-form");
        const parent = node.parentElement;
        const next = node.nextSibling;
        node.querySelector("textarea").value = "Persistent draft";
        const host = document.createElement("div");
        document.body.append(host);
        k.content.mount(node, host);
        assert(host.firstChild === node, "Mount same node");
        k.actions.run("mode");
        assert(
          node.parentElement === parent && node.nextSibling === next,
          "Restore location",
        );
        assert(
          node.querySelector("textarea").value === "Persistent draft",
          "Restore draft",
        );
        host.remove();
        k.actions.run("open", { path: "~/achievements/award-19" });
        assert(
          document.querySelector(".achievement-more").open,
          "Reveal hidden award",
        );
        const { createStorage } = await import("./js/os/kernel/storage.js");
        const blocked = createStorage(() => {
          throw new Error("blocked");
        });
        assert(
          Object.keys(blocked.read()).length === 0 &&
            !blocked.write({ theme: "ink" }),
          "Blocked storage",
        );
      });
      await p.goto(url + "#contact");
      await p.locator("#contact-name").fill("Test");
      await p.locator("#contact-email").fill("test@example.com");
      await p.locator("#contact-message").fill("Persistent draft");
      await p.locator("#submit-btn").click();
      assert.match(await p.locator("#form-status").innerText(), /unavailable/);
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
      await p.locator("#contact-email").fill("invalid");
      await p.locator("#submit-btn").click();
      assert.equal(await p.evaluate(() => calls.length), 0);
      await p.locator("#contact-email").fill("test@example.com");
      await p.locator("#submit-btn").click();
      assert.ok(await p.locator("#submit-btn").isDisabled());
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
        "Persistent draft",
      );
      await p.locator("#submit-btn").click();
      await p.evaluate(() => resolveSend());
      await p.waitForFunction(
        () => !document.getElementById("submit-btn").disabled,
      );
      assert.equal(await p.locator("#contact-message").inputValue(), "");
      assert.deepEqual(await p.evaluate(() => calls[0]), {
        service: "service_ey6jkd4",
        template: "template_c2imz39",
        fields: ["name", "email", "message"],
      });
      await p.goto(url + "#project-retired");
      await p.waitForURL("**#projects");
      const download = p.waitForEvent("download");
      await p.locator("a[download]").click();
      assert.equal(
        (await download).suggestedFilename(),
        "Shlok-Noval-Resume.pdf",
      );
      await p.goto(url);
      await p.evaluate(() => document.fonts.ready);
      assert.ok(
        await p.evaluate(() => document.fonts.check('16px "Instrument Sans"')),
      );
      if (process.env.SCREENSHOT_DIR) {
        await p.screenshot({
          path: path.join(process.env.SCREENSHOT_DIR, `phase1-${width}.png`),
        });
        await p.goto(url + "#about");
        await p.screenshot({
          path: path.join(
            process.env.SCREENSHOT_DIR,
            `phase1-about-${width}.png`,
          ),
        });
      }
      assert.deepEqual(errors, []);
      assert.deepEqual(failed, []);
      console.log(
        `PASS ${width}px: full content parity, VFS, lifecycle, actions, mount/restore, contact states, download, layout`,
      );
      await p.close();
    }
    const ctx = await browser.newContext({
      javaScriptEnabled: false,
      viewport: { width: 390, height: 844 },
    });
    const p = await ctx.newPage();
    await p.goto(url);
    assert.equal(await p.locator(".project-detail:visible").count(), 5);
    assert.ok(await p.locator("#section-nav").isVisible());
    assert.ok(await p.locator(".os-foundation a").isVisible());
    assert.equal(await p.locator("#submit-btn").isDisabled(), true);
    assert.ok(await p.locator('a[href^="mailto:"]').first().isVisible());
    console.log("PASS no-JavaScript Classic view and direct email");
    const blocked = await browser.newPage({
      viewport: { width: 720, height: 500 },
      reducedMotion: "reduce",
    });
    await blocked.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("Blocked", "SecurityError");
        },
      });
    });
    await blocked.goto(url);
    assert.equal(
      await blocked.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    assert.equal(await blocked.locator(".project-detail:visible").count(), 5);
    console.log("PASS blocked storage, reduced motion and reflow");
    for (const file of [
      "assets/profile.png",
      "assets/favicon.ico",
      "assets/shlok-noval-resume.pdf",
    ])
      assert.deepEqual(
        fs.readFileSync(path.join(root, file)),
        execFileSync("git", ["show", "7c9269e:" + file], {
          cwd: root,
          maxBuffer: 10e6,
        }),
      );
    console.log("PASS original asset byte parity");
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
