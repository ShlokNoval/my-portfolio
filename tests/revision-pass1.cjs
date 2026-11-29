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
  const issues = [];
  try {
    for (const width of [1440, 390, 720]) {
      const p = await browser.newPage({
        viewport: { width, height: 1000 },
        hasTouch: width === 390,
        isMobile: width === 390,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.route("**/email.min.js", (r) => r.abort());
      const started = Date.now();
      await p.goto(url);
      await p.waitForSelector(".os-boot-log");
      await p.keyboard.press("Space");
      await p
        .getByRole("dialog", { name: "Choose a session", exact: true })
        .waitFor();
      await p.keyboard.press("Enter");
      await ready(p, "~/home");
      assert.ok(
        Date.now() - started < 10000,
        "Home access must take under ten seconds",
      );
      assert.equal(await p.locator(".os-window").count(), 1);
      const data = await p.evaluate(
        async () => (await import("./js/os/entry.js")).kernel.presentation,
      );
      const home = p.locator(".home-app");
      for (const value of Object.values(data.hero))
        assert.ok((await home.innerText()).includes(value));
      assert.ok((await home.innerText()).includes(data.status.title));
      assert.ok((await home.innerText()).includes(data.status.detail));
      assert.equal(data.projects.length, 5);
      assert.equal(data.counts.skills, 56);
      assert.equal(
        await p
          .locator(".os-strip")
          .getByRole("button", { name: "Resume", exact: true })
          .isVisible(),
        true,
      );
      assert.equal(
        await p
          .locator(".os-strip")
          .getByRole("button", { name: "Contact", exact: true })
          .isVisible(),
        true,
      );
      if (width === 1440) {
        assert.deepEqual(
          await p.locator(".os-rail .rail-label").allTextContents(),
          [
            "Home",
            "Projects",
            "Experience",
            "Achievements",
            "Skills",
            "About",
            "Education",
            "Resume",
            "Contact",
            "Terminal",
            "Settings",
          ],
        );
        assert.ok((await p.locator(".os-rail").boundingBox()).width >= 176);
        await p
          .getByRole("button", { name: "Compact navigation", exact: true })
          .click();
        assert.equal(
          await p.locator(".os-rail .rail-label:visible").count(),
          11,
        );
        await p.reload();
        await ready(p, "~/home");
        assert.equal(await p.locator(".os-boot-log").count(), 0);
        assert.equal(
          await p.locator("#os-root").getAttribute("data-rail-compact"),
          "true",
        );
        await p
          .getByRole("button", { name: "Expand navigation", exact: true })
          .click();
      } else {
        assert.deepEqual(
          await p.locator(".os-mobile-dock button span").allTextContents(),
          ["Home", "Projects", "Experience", "Contact", "More"],
        );
        await p
          .locator(".os-mobile-dock")
          .getByRole("button", { name: "More", exact: true })
          .click();
        assert.equal(await p.locator(".os-mobile-home").isVisible(), true);
        await p
          .locator(".os-mobile-dock")
          .getByRole("button", { name: "Home", exact: true })
          .click();
      }
      await p.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll(".os-window")].flatMap((el) =>
            el.getAnimations().map((a) => a.finished.catch(() => {})),
          ),
        ),
      );
      await p.screenshot({
        path: path.join(
          process.env.TEMP,
          "shlok-portfolio-qa",
          `revision-home-${width}.png`,
        ),
      });
      await p.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
      for (const app of [
        "~/home",
        "~/projects",
        "~/experience",
        "~/achievements",
        "~/skills",
        "~/about",
        "~/education",
        "~/documents/resume.pdf",
        "~/contact",
        "@terminal",
        "@settings",
      ]) {
        await action(p, "open", { path: app });
        await ready(p, app);
        const title = await p
          .locator(`.os-window[data-path="${app}"] .os-window-title`)
          .innerText();
        assert.ok(!/[~@]|\d{4}/.test(title));
        await action(p, "theme", { value: "ink" });
        const dark = await p.evaluate(() =>
          axe.run(document.querySelector("#os-root"), {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          }),
        );
        issues.push(
          ...dark.violations.map((v) => ({
            width,
            app,
            theme: "ink",
            id: v.id,
          })),
        );
        await action(p, "theme", { value: "paper" });
        const result = await p.evaluate(() =>
          axe.run(document.querySelector("#os-root"), {
            runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
          }),
        );
        issues.push(
          ...result.violations.map((v) => ({
            width,
            app,
            id: v.id,
            targets: v.nodes.map((n) => n.target),
          })),
        );
        assert.ok(
          await p
            .locator(`.os-window[data-path="${app}"] .os-window-body`)
            .evaluate((el) => el.scrollWidth <= el.clientWidth + 2),
          `overflow ${app} ${width}`,
        );
      }
      await action(p, "launcher");
      assert.ok(
        !/[~]|@files|Packages|Modules|Changelog|Documents|Mail/.test(
          await p.locator(".os-search-results").innerText(),
        ),
      );
      await p.keyboard.press("Escape");
      await action(p, "open", { path: "~/contact" });
      await p.locator('.os-window input[name="name"]').fill("Pass one draft");
      await action(p, "mode", { value: "classic" });
      assert.equal(await p.locator(".project-detail:visible").count(), 5);
      assert.equal(await p.locator(".featured-wins").count(), 0);
      assert.equal(await p.locator(".awards-list > li").count(), 19);
      assert.equal(
        await p.locator('input[name="name"]').inputValue(),
        "Pass one draft",
      );
      assert.deepEqual(errors, []);
      await p.close();
      console.log(
        "PASS navigation, Home, apps, Classic restoration and accessibility at " +
          width,
      );
    }
    const p = await browser.newPage({
      viewport: { width: 1440, height: 1000 },
    });
    await p.context().grantPermissions(["clipboard-read", "clipboard-write"]);
    await p.route("**/email.min.js", (r) => r.abort());
    await p.goto(url + "#os?file=@terminal");
    await ready(p, "@terminal");
    await p.evaluate(() => {
      window.open = (href) => {
        window.lastOpened = href;
        return null;
      };
    });
    const input = p.getByRole("textbox", { name: "Terminal command" }),
      output = p.locator(".terminal-output");
    for (const cmd of [
      "help",
      "about",
      "projects",
      "project",
      "project 1",
      "project ANNADA",
      "experience",
      "achievements",
      "achievements all",
      "skills",
      "education",
      "contact",
      "github",
      "linkedin",
      "email",
      "theme",
    ]) {
      await input.fill(cmd);
      await input.press("Enter");
      await p.waitForTimeout(40);
      assert.ok(
        !/could not finish|~\/|Read-only virtual/.test(
          await output.innerText(),
        ),
        cmd,
      );
    }
    assert.ok((await output.innerText()).includes("Flutter"));
    assert.ok((await output.locator('a[href*="github.com"]').count()) > 0);
    await input.fill("proejcts");
    await input.press("Enter");
    assert.ok((await output.innerText()).includes("Did you mean projects?"));
    await input.fill("proj");
    await input.press("Tab");
    assert.equal(await input.inputValue(), "projects");
    await input.press("ArrowUp");
    assert.equal(await input.inputValue(), "proejcts");
    const download = p.waitForEvent("download");
    await input.fill("resume");
    await input.press("Enter");
    assert.match((await download).suggestedFilename(), /resume/i);
    await input.fill("clear");
    await input.press("Enter");
    assert.equal(await output.innerText(), "");
    await input.fill("home");
    await input.press("Enter");
    await ready(p, "~/home");
    for (const session of ["Recruiter", "Developer", "Guest"]) {
      await action(p, "session");
      await p.getByRole("button", { name: session, exact: true }).click();
      await ready(p, "~/home");
      assert.equal(
        await p.locator(".os-window").count(),
        session === "Guest" ? 1 : 2,
      );
      assert.equal(
        await p
          .locator('.os-window[data-active="true"]')
          .getAttribute("data-path"),
        "~/home",
      );
    }
    await p.goto(url);
    await ready(p, "~/home");
    assert.equal(await p.locator("dialog[open]").count(), 0);
    console.log(
      "PASS terminal zero-argument commands, details, typo suggestions, completion/history, download and all session layouts",
    );
    await action(p, "open", { path: "~/contact" });
    await ready(p, "~/contact");
    await p.evaluate(() => {
      window.emailjs = {
        init() {},
        sendForm: () => Promise.reject(new Error("simulated failure")),
      };
    });
    await p.locator('.os-window input[name="name"]').fill("Test");
    await p.locator('.os-window input[name="email"]').fill("test@example.com");
    await p.locator(".os-window textarea").fill("Failure preserves this draft");
    await p.locator(".os-window #submit-btn").click();
    await p
      .locator(".os-window .form-status:not([hidden])")
      .filter({ hasText: "Failed to send message." })
      .waitFor();
    assert.equal(
      await p.locator(".os-window textarea").inputValue(),
      "Failure preserves this draft",
    );
    await p.evaluate(() => {
      window.emailjs = {
        init() {},
        sendForm: () => Promise.resolve({ status: 200 }),
      };
    });
    await p.locator('.os-window input[name="name"]').fill("Test");
    await p.locator('.os-window input[name="email"]').fill("test@example.com");
    await p.locator(".os-window textarea").fill("Simulated acceptance only");
    await p.locator(".os-window #submit-btn").click();
    await p
      .getByText(
        "Message accepted by the email service. Inbox delivery is not confirmed.",
        { exact: true },
      )
      .waitFor();
    assert.equal(await p.locator("#form-status").isVisible(), false);
    await action(p, "mode", { value: "classic" });
    assert.equal(await p.locator("#form-status").isVisible(), true);
    console.log(
      "PASS honest service acceptance status; Classic original behavior restored",
    );
    const direct = await browser.newPage();
    await direct.route("**/email.min.js", (r) => r.abort());
    await direct.goto(url);
    await direct.waitForSelector(".os-boot-log");
    await direct
      .getByRole("dialog", { name: "ShlokOS", exact: true })
      .getByRole("button", { name: "Contact", exact: true })
      .click();
    await ready(direct, "~/contact");
    await direct.waitForTimeout(100);
    assert.equal(await direct.locator("dialog[open]").count(), 0);
    await direct.close();
    const reduced = await browser.newPage({
      viewport: { width: 390, height: 844 },
      reducedMotion: "reduce",
    });
    await reduced.route("**/email.min.js", (r) => r.abort());
    await reduced.goto(url + "#os?file=~/home");
    await ready(reduced, "~/home");
    assert.equal(
      await reduced.locator(".os-scene").getAttribute("data-renderer"),
      "static",
    );
    await reduced.keyboard.press("F6");
    assert.equal(
      await reduced.evaluate(() =>
        document.activeElement.getAttribute("aria-label"),
      ),
      "ShlokOS launcher",
    );
    await reduced.keyboard.press("Control+k");
    await reduced
      .getByRole("searchbox", { name: "Search everything" })
      .fill("Projects");
    await reduced.keyboard.press("Enter");
    await ready(reduced, "~/projects");
    await reduced.close();
    console.log("PASS keyboard navigation and reduced motion");
    fs.writeFileSync(
      path.join(process.env.TEMP, "shlok-portfolio-qa", "revision-axe.json"),
      JSON.stringify(issues, null, 2),
    );
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  server.close();
  process.exitCode = 1;
});
