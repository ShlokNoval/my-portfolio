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
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const action = (p, id, args = {}) =>
    p.evaluate(
      async ({ id, args }) => {
        await (await import("./js/os/entry.js")).kernel.actions.run(id, args);
      },
      { id, args },
    );
  const ready = (p, path) =>
    p
      .locator(`.os-window[data-path="${path}"] [data-app-state="ready"]`)
      .waitFor();
  const errors = [];
  const audits = [];
  try {
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
      deviceScaleFactor: 3,
    });
    p.on("pageerror", (e) => errors.push(e.message));
    await p.route("**/email.min.js", (r) => r.abort());
    await p.addInitScript(() => {
      window.wallpaperText = [];
      const fn = CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        if (this.canvas.closest(".os-wallpaper"))
          window.wallpaperText.push(String(text));
        return fn.call(this, text, ...rest);
      };
    });
    await p.goto(url + "#os?workspace=0");
    await p.waitForSelector('.os-wallpaper[data-renderer="canvas"]');
    const wall = p.locator(".os-wallpaper");
    assert.equal(await wall.innerText(), "");
    assert.equal(
      await p.locator(".os-graph-node,.os-desktop-caption").count(),
      0,
    );
    assert.equal(await wall.locator("canvas").count(), 1);
    assert.equal(await wall.getAttribute("data-particles"), "220");
    assert.equal(await wall.getAttribute("data-targets"), "18");
    assert.equal(await wall.getAttribute("data-dpr"), "2");
    await p.mouse.move(850, 480);
    await p.waitForFunction(() =>
      /^\d{2}$/.test(document.querySelector(".os-wallpaper").dataset.locked),
    );
    assert.ok(
      await p.evaluate(
        () =>
          wallpaperText.length > 0 &&
          wallpaperText.every((t) => /^\d{2}$/.test(t)),
      ),
    );
    const ripple = Number((await wall.getAttribute("data-ripples")) || 0);
    await p.mouse.click(850, 480);
    assert.equal(Number(await wall.getAttribute("data-ripples")), ripple + 1);
    await action(p, "open", { path: "@settings" });
    await ready(p, "@settings");
    assert.ok(Number(await wall.getAttribute("data-ripples")) > ripple + 1);
    const selector = p.getByRole("combobox", {
      name: "Wallpaper",
      exact: true,
    });
    assert.deepEqual(await selector.locator("option").allTextContents(), [
      "Tracker",
      "Oscilloscope",
      "Plain",
    ]);
    await selector.selectOption("oscilloscope");
    assert.equal(await wall.getAttribute("data-wallpaper"), "oscilloscope");
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "pass2-settings.png",
      ),
      scale: "css",
    });
    await selector.selectOption("plain");
    await p.waitForTimeout(80);
    const plainFrames = await wall.getAttribute("data-frames");
    await p.waitForTimeout(200);
    assert.equal(await wall.getAttribute("data-frames"), plainFrames);
    assert.equal(await wall.locator("canvas").isVisible(), false);
    await p.reload();
    await ready(p, "@settings");
    assert.equal(
      await p
        .getByRole("combobox", { name: "Wallpaper", exact: true })
        .inputValue(),
      "plain",
    );
    await action(p, "wallpaper", { value: "tracker" });
    await p
      .getByRole("button", { name: "Maximize or restore", exact: true })
      .click();
    await p.waitForTimeout(80);
    const covered = await wall.getAttribute("data-frames");
    await p.waitForTimeout(200);
    assert.equal(await wall.getAttribute("data-frames"), covered);
    await p
      .getByRole("button", { name: "Maximize or restore", exact: true })
      .click();
    await p.waitForTimeout(100);
    assert.notEqual(await wall.getAttribute("data-frames"), covered);
    await p.evaluate(() => {
      Object.defineProperty(document, "hidden", {
        configurable: true,
        get: () => true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const hidden = await wall.getAttribute("data-frames");
    await p.waitForTimeout(200);
    assert.equal(await wall.getAttribute("data-frames"), hidden);
    await p.evaluate(() => {
      delete document.hidden;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await action(p, "motion", { value: "reduced" });
    await p.waitForTimeout(100);
    const still = await wall.getAttribute("data-frames");
    await p.mouse.move(1100, 700);
    await p.mouse.click(1100, 700);
    await p.waitForTimeout(200);
    assert.equal(await wall.getAttribute("data-frames"), still);
    await action(p, "motion", { value: "system" });
    await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    for (const theme of ["ink", "paper"]) {
      await action(p, "theme", { value: theme });
      const result = await p.evaluate(() =>
        axe.run(document.querySelector("#os-root"), {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        }),
      );
      audits.push(...result.violations);
    }
    await action(p, "power-intro");
    await p.waitForSelector(".os-tour-stage canvas");
    await p
      .locator(".os-power-scroll")
      .evaluate(
        (el) => (el.scrollTop = (el.scrollHeight - el.clientHeight) * 0.5),
      );
    await p.keyboard.press("Escape");
    await p.waitForSelector(".os-tour-stage", { state: "detached" });
    assert.equal(await p.locator(".os-scene canvas").count(), 1);
    await p
      .locator(".os-window")
      .getByRole("button", { name: "Close", exact: true })
      .click();
    await p.waitForTimeout(250);
    await p.waitForFunction(
      () =>
        Number(document.querySelector(".os-wallpaper").dataset.acquisitions) >
        0,
      {},
      { timeout: 22000 },
    );
    const cadence = await p.evaluate(
      () =>
        new Promise((resolve) => {
          let last;
          const a = [];
          function tick(t) {
            if (last) a.push(t - last);
            last = t;
            if (a.length < 120) requestAnimationFrame(tick);
            else
              resolve({
                fps: 1000 / (a.reduce((s, x) => s + x, 0) / a.length),
                p95: a.sort((a, b) => a - b)[114],
              });
          }
          requestAnimationFrame(tick);
        }),
    );
    console.log("Tracker cadence", cadence);
    assert.ok(cadence.fps > 45);
    await action(p, "wallpaper", { value: "oscilloscope" });
    await p.screenshot({
      path: path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "pass2-oscilloscope.png",
      ),
      scale: "css",
    });
    await action(p, "mode", { value: "classic" });
    assert.equal(await p.locator(".os-scene").count(), 0);
    assert.equal(await p.locator(".project-detail:visible").count(), 5);
    console.log(
      "PASS Tracker/IDs/ripples, settings/persistence, pause/reduced motion, tour, reacquisition, teardown and Classic",
    );
    for (const mode of [
      "mobile",
      "low-device",
      "no-canvas",
      "blocked-storage",
      "reduced",
    ]) {
      const q = await browser.newPage({
        viewport: { width: mode === "mobile" ? 390 : 1280, height: 900 },
        hasTouch: mode === "mobile",
        reducedMotion: mode === "reduced" ? "reduce" : "no-preference",
      });
      q.on("pageerror", (e) => errors.push(e.message));
      await q.route("**/email.min.js", (r) => r.abort());
      if (mode === "low-device")
        await q.addInitScript(() =>
          Object.defineProperty(navigator, "hardwareConcurrency", {
            get: () => 2,
          }),
        );
      if (mode === "no-canvas")
        await q.addInitScript(
          () => (HTMLCanvasElement.prototype.getContext = () => null),
        );
      if (mode === "blocked-storage")
        await q.addInitScript(() => {
          Storage.prototype.getItem = () => {
            throw new Error("blocked");
          };
          Storage.prototype.setItem = () => {
            throw new Error("blocked");
          };
        });
      await q.goto(url + "#os?file=@settings");
      await ready(q, "@settings");
      const w = q.locator(".os-wallpaper");
      if (mode === "no-canvas") {
        assert.equal(await w.getAttribute("data-renderer"), "static");
        assert.equal(await w.locator("canvas").count(), 0);
        assert.equal(await w.locator(".tracker-static").isVisible(), true);
      } else {
        assert.equal(await w.getAttribute("data-renderer"), "canvas");
        if (["mobile", "low-device"].includes(mode)) {
          assert.equal(await w.getAttribute("data-particles"), "150");
          assert.equal(await w.getAttribute("data-targets"), "12");
        }
      }
      if (["mobile", "reduced"].includes(mode)) {
        await q.waitForTimeout(80);
        const f = await w.getAttribute("data-frames");
        await q.waitForTimeout(150);
        assert.equal(await w.getAttribute("data-frames"), f);
      }
      for (const value of ["oscilloscope", "plain", "tracker"]) {
        await q
          .getByRole("combobox", { name: "Wallpaper", exact: true })
          .selectOption(value);
        assert.equal(await w.getAttribute("data-wallpaper"), value);
      }
      await action(q, "mode", { value: "classic" });
      assert.equal(await q.locator(".project-detail:visible").count(), 5);
      await q.close();
      console.log("PASS " + mode);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(audits, []);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
