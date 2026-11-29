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
      async ({ id, args }) =>
        (await import("./js/os/entry.js")).kernel.actions.run(id, args),
      { id, args },
    );
  execFileSync("python", ["scripts/build_styles.py", "--check"], { cwd: root });
  const findings = [];
  try {
    for (const width of [1440, 390, 320]) {
      const p = await browser.newPage({
        viewport: { width, height: 900 },
        hasTouch: width < 800,
        isMobile: width < 800,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/email.min.js", (r) => r.abort());
      await p.goto(url + "#os?file=@settings");
      await p.waitForSelector('[data-app-state="ready"]');
      await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
      if (width < 800) {
        await p
          .getByRole("button", { name: "Home screen", exact: true })
          .click();
        assert.equal(await p.locator(".os-mobile-home").isVisible(), true);
        await p
          .locator(".os-mobile-grid")
          .getByRole("button", { name: "Mail", exact: true })
          .click();
        await p.waitForSelector(
          '.os-window[data-path="~/contact"] [data-app-state="ready"]',
        );
        assert.equal(
          await p.evaluate(
            () => document.activeElement.closest(".os-window")?.dataset.path,
          ),
          "~/contact",
        );
        await p.locator('.os-window input[name="name"]').fill("Mobile draft");
        await p
          .getByRole("button", { name: "Home screen", exact: true })
          .click();
        await p
          .locator(".os-mobile-grid")
          .getByRole("button", { name: "Packages", exact: true })
          .click();
        await p.waitForSelector(
          '.os-window[data-path="~/projects"] [data-app-state="ready"]',
        );
        assert.equal(
          await p.locator(".os-stage > .os-window:visible").count(),
          1,
        );
        await p.getByRole("button", { name: "Back", exact: true }).click();
        assert.equal(
          await p.locator('.os-window input[name="name"]').inputValue(),
          "Mobile draft",
        );
        await p
          .getByRole("button", { name: "App switcher", exact: true })
          .click();
        await p.waitForSelector(".os-window-preview");
        await p
          .getByRole("button", { name: "Close dialog", exact: true })
          .click();
        await p.waitForTimeout(100);
        assert.equal(
          await p.locator(".os-stage > .os-window:visible").count(),
          1,
        );
        await p
          .getByRole("button", { name: "Home screen", exact: true })
          .click();
        await p.screenshot({
          path: path.join(
            process.env.TEMP,
            "shlok-portfolio-qa",
            `phase5-home-${width}.png`,
          ),
        });
      }
      for (const theme of ["paper", "ink"]) {
        await action(p, "theme", { value: theme });
        for (const app of [
          "@settings",
          "~",
          "~/projects",
          "~/skills",
          "~/experience",
          "~/home",
          "~/about",
          "~/achievements",
          "~/education",
          "~/documents/resume.pdf",
          "~/contact",
          "@terminal",
          "@monitor",
        ]) {
          await action(p, "open", { path: app });
          await p
            .locator(`.os-window[data-path="${app}"] [data-app-state="ready"]`)
            .waitFor();
          const result = await p.evaluate(() =>
            axe.run(document.querySelector("#os-root"), {
              runOnly: {
                type: "tag",
                values: ["wcag2a", "wcag2aa", "wcag21aa"],
              },
            }),
          );
          for (const v of result.violations)
            findings.push({
              width,
              theme,
              app,
              id: v.id,
              nodes: v.nodes.map((n) => ({
                target: n.target,
                summary: n.failureSummary,
              })),
            });
          assert.ok(
            await p
              .locator('.os-window[data-active="true"] .os-window-body')
              .evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
            `overflow ${width} ${app}`,
          );
        }
      }
      await action(p, "power-intro");
      const introAudit = await p.evaluate(() =>
        axe.run(document.querySelector("#os-root"), {
          runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
        }),
      );
      for (const v of introAudit.violations)
        findings.push({
          width,
          app: "intro",
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        });
      await p.keyboard.press("Escape");
      await action(p, "mode", { value: "classic" });
      assert.equal(await p.locator(".project-detail:visible").count(), 5);
      assert.deepEqual(errors, []);
      await p.close();
      console.log("PASS mobile/navigation/layout and audited apps at " + width);
    }
    const fallback = await browser.newPage();
    await fallback.route("**/js/os/entry.js", (r) => r.abort());
    await fallback.route("**/email.min.js", (r) => r.abort());
    await fallback.goto(url);
    await fallback.waitForSelector("main#main", {
      state: "visible",
      timeout: 7000,
    });
    assert.equal(await fallback.locator(".project-detail:visible").count(), 5);
    await fallback.close();
    const motion = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    await motion.route("**/email.min.js", (r) => r.abort());
    await motion.goto(url + "#os?workspace=0");
    await motion.waitForSelector('.os-scene[data-renderer="webgl"]');
    const frames = await motion.evaluate(
      () =>
        new Promise((resolve) => {
          const samples = [];
          let last;
          function tick(t) {
            if (last) samples.push(t - last);
            last = t;
            if (samples.length < 120) requestAnimationFrame(tick);
            else {
              const sorted = [...samples].sort((a, b) => a - b);
              resolve({
                fps: 1000 / (samples.reduce((a, b) => a + b) / samples.length),
                p95: sorted[Math.floor(sorted.length * 0.95)],
              });
            }
          }
          requestAnimationFrame(tick);
        }),
    );
    fs.writeFileSync(
      path.join(
        process.env.TEMP,
        "shlok-portfolio-qa",
        "phase5-frame-timing.json",
      ),
      JSON.stringify(frames, null, 2),
    );
    console.log("Measured desktop graph cadence", frames);
    assert.ok(frames.fps >= 45, "Unexpected severe graph frame slowdown");
    await motion.close();
    const touch = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    await touch.route("**/email.min.js", (r) => r.abort());
    await touch.goto(url + "#os?file=@settings");
    await touch.waitForSelector('[data-app-state="ready"]');
    const cdp = await touch.context().newCDPSession(touch);
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: 195, y: 820 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: 195, y: 755 }],
    });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await touch
      .getByRole("dialog", { name: "Open windows", exact: true })
      .waitFor();
    await touch.keyboard.press("Escape");
    await touch.waitForTimeout(100);
    await touch.getByRole("button", { name: "Home screen", exact: true }).tap();
    assert.equal(await touch.locator(".os-mobile-home").isVisible(), true);
    await touch.close();
    const keyboard = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    await keyboard.route("**/email.min.js", (r) => r.abort());
    await keyboard.goto(url + "#os?file=@settings");
    await keyboard.waitForSelector('[data-app-state="ready"]');
    await keyboard.keyboard.press("Tab");
    assert.equal(
      await keyboard.evaluate(
        () => !!document.activeElement.closest(".os-window"),
      ),
      true,
    );
    await keyboard.keyboard.press("F6");
    assert.equal(
      await keyboard
        .getByRole("button", { name: "ShlokOS launcher" })
        .evaluate((el) => el === document.activeElement),
      true,
    );
    await keyboard.keyboard.press("Control+k");
    await keyboard
      .getByRole("searchbox", { name: "Search apps, files and actions" })
      .waitFor();
    await keyboard.keyboard.press("Escape");
    // 720 CSS pixels represents the reflow width of a 1440px screen at 200% zoom.
    await keyboard.evaluate(() =>
      Promise.all(
        [...document.querySelectorAll(".os-window")].flatMap((el) =>
          el.getAnimations().map((a) => a.finished.catch(() => {})),
        ),
      ),
    );
    const desktopBox = await keyboard
      .locator('.os-window[data-active="true"]')
      .boundingBox();
    await keyboard.setViewportSize({ width: 720, height: 500 });
    await keyboard.waitForTimeout(100);
    assert.equal(await keyboard.locator(".os-mobile-dock").isVisible(), true);
    assert.ok(
      await keyboard
        .locator('.os-window[data-active="true"] .os-window-body')
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
    );
    await keyboard.setViewportSize({ width: 1440, height: 1000 });
    await keyboard.waitForTimeout(100);
    assert.equal(await keyboard.locator(".os-rail").isVisible(), true);
    const restoredBox = await keyboard
      .locator('.os-window[data-active="true"]')
      .boundingBox();
    assert.equal(restoredBox.width, desktopBox.width);
    assert.equal(restoredBox.height, desktopBox.height);
    await keyboard.close();
    console.log(
      "PASS touch swipe/taps, keyboard focus escape, launcher and 200% equivalent reflow",
    );
    fs.writeFileSync(
      path.join(process.env.TEMP, "shlok-portfolio-qa", "phase5-axe.json"),
      JSON.stringify(findings, null, 2),
    );
    console.log("Accessibility violations:", findings.length);
    if (findings.length)
      console.log(JSON.stringify(findings.slice(0, 5), null, 2));
    assert.equal(findings.length, 0);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
