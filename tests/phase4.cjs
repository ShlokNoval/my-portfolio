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
  const action = (p, id, args = {}) =>
    p.evaluate(
      async ({ id, args }) =>
        (await import("./js/os/entry.js")).kernel.actions.run(id, args),
      { id, args },
    );
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 3,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "warning") errors.push(m.text());
    });
    await p.route("**/email.min.js", (r) => r.abort());
    await p.goto(url + "#os?file=@terminal");
    await p.waitForSelector('.os-scene[data-renderer="webgl"]');
    const graph = await p.evaluate(async () => {
      const { kernel } = await import("./js/os/entry.js");
      const { graphModel } = await import("./js/os/scene/model.js");
      const m = graphModel(kernel.vfs);
      return {
        count: m.nodes.length,
        projects: m.nodes.filter((n) => n.type === "project").length,
        edges: m.edges.length,
        valid: m.edges.every(([a, b]) =>
          kernel.vfs
            .get(m.nodes[a].path)
            .tags.some(
              (t) =>
                t.trim().toLowerCase() === m.nodes[b].name.trim().toLowerCase(),
            ),
        ),
      };
    });
    assert.equal(graph.count, 61);
    assert.equal(graph.projects, 5);
    assert.ok(graph.edges > 0 && graph.valid);
    assert.equal(await p.locator(".os-scene canvas").count(), 1);
    assert.ok(
      await p
        .locator(".os-scene canvas")
        .evaluate((c) => c.width <= c.clientWidth * 2),
    );
    await p
      .locator(".os-window")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await p.waitForTimeout(250);
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "phase4-graph.png",
      ),
      scale: "css",
    });
    const node = p.locator('.os-graph-node[data-type="project"]').first();
    await node.focus();
    await p.keyboard.press("Enter");
    await p.waitForSelector('.os-window [data-app-state="ready"]');
    const target = await node.getAttribute("data-path");
    assert.equal(
      await p.locator(".os-scene").getAttribute("data-active"),
      target,
    );
    // Maximize through the same button visitors use; frames must stop.
    await p
      .getByRole("button", { name: "Maximize or restore", exact: true })
      .click();
    await p.waitForTimeout(100);
    const before = await p.locator(".os-scene").getAttribute("data-frames");
    await p.waitForTimeout(250);
    assert.equal(
      await p.locator(".os-scene").getAttribute("data-frames"),
      before,
    );
    await p
      .getByRole("button", { name: "Maximize or restore", exact: true })
      .click();
    await p.waitForTimeout(100);
    assert.notEqual(
      await p.locator(".os-scene").getAttribute("data-frames"),
      before,
    );
    console.log(
      "PASS exact VFS graph relationships, keyboard opening, focus highlighting, single canvas, DPR cap and covered pause",
    );
    await action(p, "power-intro");
    await p.waitForSelector(".os-power-intro");
    assert.equal(await p.locator(".os-scene canvas").count(), 1);
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "phase4-intro.png",
      ),
      scale: "css",
    });
    await p.locator(".os-power-scroll").evaluate((el) => {
      el.scrollTop = (el.scrollHeight - el.clientHeight) * 0.5;
    });
    await p.waitForTimeout(100);
    assert.ok(
      Number(
        await p
          .locator(".os-power-intro")
          .evaluate((el) => el.style.getPropertyValue("--power-progress")),
      ) > 0.4,
    );
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "phase4-exploded.png",
      ),
      scale: "css",
    });
    await p.keyboard.press("Escape");
    await p.waitForSelector(".os-power-intro", { state: "detached" });
    await action(p, "tasks");
    await p.waitForSelector(".os-window-preview .os-window");
    assert.equal(await p.locator(".project-detail").count(), 5);
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "phase4-overview.png",
      ),
      scale: "css",
    });
    await p.getByRole("button", { name: "Close dialog", exact: true }).click();
    await p.waitForTimeout(100);
    assert.equal(await p.locator(".os-stage > .os-window").count(), 1);
    await p.keyboard.press("Control+Alt+ArrowRight");
    await p.waitForTimeout(380);
    assert.equal(await p.locator(".os-window:visible").count(), 0);
    await p.keyboard.press("Control+Alt+ArrowLeft");
    await p.waitForTimeout(380);
    assert.equal(await p.locator(".os-window:visible").count(), 1);
    await action(p, "open", { path: "~/contact" });
    await p.waitForSelector(
      '.os-window[data-path="~/contact"] [data-app-state="ready"]',
    );
    await p.locator('.os-window input[name="name"]').fill("Draft preserved");
    await action(p, "power-intro");
    await p.getByRole("button", { name: "Skip intro", exact: true }).click();
    assert.equal(
      await p.locator('.os-window input[name="name"]').inputValue(),
      "Draft preserved",
    );
    await action(p, "mode", { value: "classic" });
    assert.equal(await p.locator(".os-scene").count(), 0);
    assert.equal(
      await p.locator('input[name="name"]').inputValue(),
      "Draft preserved",
    );
    assert.equal(await p.locator(".project-detail:visible").count(), 5);
    assert.deepEqual(errors, []);
    console.log(
      "PASS scroll progress, replay/skip, live Overview restoration, workspace transitions, draft preservation and scene teardown",
    );
    for (const kind of ["reduced", "low", "no-webgl", "blocked-storage"]) {
      const q = await browser.newPage({
        viewport: { width: 1280, height: 900 },
        reducedMotion: kind === "reduced" ? "reduce" : "no-preference",
      });
      await q.route("**/email.min.js", (r) => r.abort());
      if (kind === "low")
        await q.addInitScript(() =>
          Object.defineProperty(navigator, "hardwareConcurrency", {
            get: () => 2,
          }),
        );
      if (kind === "no-webgl")
        await q.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...args) {
            return type.startsWith("webgl")
              ? null
              : original.call(this, type, ...args);
          };
        });
      if (kind === "blocked-storage")
        await q.addInitScript(() => {
          Storage.prototype.setItem = () => {
            throw new Error("blocked");
          };
          Storage.prototype.getItem = () => {
            throw new Error("blocked");
          };
        });
      await q.goto(url + "#os?file=@settings");
      await q.waitForSelector(".os-scene");
      await q.waitForTimeout(500);
      if (kind !== "blocked-storage") {
        assert.equal(
          await q.locator(".os-scene").getAttribute("data-renderer"),
          "static",
        );
        assert.equal(await q.locator(".os-scene canvas").count(), 0);
      }
      await action(q, "power-intro");
      await q
        .locator(".os-power-intro")
        .getByRole("button", { name: "Projects", exact: true })
        .click();
      await q.waitForSelector(
        '.os-window[data-path="~/projects"] [data-app-state="ready"]',
      );
      await action(q, "mode", { value: "classic" });
      assert.equal(await q.locator(".project-detail:visible").count(), 5);
      await q.close();
    }
    console.log(
      "PASS reduced-motion, low-device, no-WebGL and blocked-storage fallbacks",
    );
    const first = await browser.newPage({
      viewport: { width: 1280, height: 900 },
    });
    await first.route("**/email.min.js", (r) => r.abort());
    await first.goto(url);
    await first.waitForSelector(".os-boot-log");
    await first.keyboard.press("Space");
    await first.waitForSelector(".os-power-intro");
    await first
      .locator(".os-power-intro")
      .getByRole("button", { name: "Projects", exact: true })
      .click();
    await first.waitForSelector(
      '.os-window[data-path="~/projects"] [data-app-state="ready"]',
    );
    assert.equal(await first.locator("dialog[open]").count(), 0);
    await action(first, "power-intro");
    await first.waitForSelector(".os-power-intro", {
      state: "detached",
      timeout: 12000,
    });
    console.log("PASS first-visit direct access and ten-second tour limit");
    await first.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hiddenFrames = await first
      .locator(".os-scene")
      .getAttribute("data-frames");
    await first.waitForTimeout(200);
    assert.equal(
      await first.locator(".os-scene").getAttribute("data-frames"),
      hiddenFrames,
    );
    await first.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await first
      .locator(".os-scene canvas")
      .evaluate((c) =>
        c.getContext("webgl2").getExtension("WEBGL_lose_context").loseContext(),
      );
    await first.waitForSelector('.os-scene[data-renderer="static"]');
    assert.equal(await first.locator(".os-scene svg").isVisible(), true);
    await action(first, "power-intro");
    await first
      .locator(".os-power-intro")
      .getByRole("button", { name: "Skip intro", exact: true })
      .click();
    assert.equal(await first.locator(".os-scene svg").isVisible(), true);
    console.log(
      "PASS hidden-tab pause and context-loss fallback across replay",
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
