# ShlokOS

A static portfolio enhanced with an original desktop shell. HTML, CSS, native ES modules and the already-vendored Three.js; no framework migration or new runtime package. Phases 1-5 are implemented. This repository contains the completed desktop and phone portfolio shells.

## Run and review

After changing any authored CSS, run `python scripts/build_styles.py`. The committed `css/portfolio.css` combines the source stylesheets; edit those source files, not the generated bundle. Check freshness with `python scripts/build_styles.py --check`. No package install or framework build is required to serve the site.

From this directory run `python -m http.server 8002 --bind 127.0.0.1`, then visit http://127.0.0.1:8002/ . Use HTTP, not a local `file:` URL. Classic is available from every screen and directly at `/?view=classic`.

Choose Developer to open Files and Terminal, or Recruiter for Documents and Packages. Ctrl/Cmd+K opens the launcher. The rail and System menu expose the apps, workspaces, settings and window controls. The window menu supports snapping; Ctrl+Alt+T toggles tiling. F6 exits window focus to the shell. The complete shortcut list is in Settings.

## Content contract

`index.html` is the only authored portfolio content, frozen against commit `7c9269e`. The HTML retains all descriptions, dates, original order, URLs, metadata and fields. Original portrait, favicon and résumé bytes are unchanged. No JSON content mirror is maintained.

The VFS indexes references to the original nodes and their text nodes. Built-in application entries (such as `@terminal` and `@settings`) come from the app catalog and are reachable from Files, the launcher, deep links and terminal `open`. Parent reads stay complete when a child is mounted in another app, and OS chrome never contaminates search/terminal content. Readers temporarily move original nodes with restoration markers. Overlapping source ownership is rejected/resolved before mounting. Switching to Classic restores every node, attribute and temporary link label. Contact always has one live form instance and retains drafts across mode switches. Drafts are never written to storage.

Packages uses `Source` as OS chrome for existing repository actions, restoring the exact original label in Classic. There are no invented Run/demo links. Filters change visibility without reordering source entries. All secondary labels, lists and previews derive from the VFS, never independently authored copies.

## Architecture

- `css/tokens.css`: Ink/Paper palette, typography, spacing and motion tokens. Local IBM Plex Mono, Instrument Sans and Instrument Serif fonts retain their OFL licenses.
- `css/classic.css`, `css/os.css`, `css/apps.css`: Classic presentation, shell/window layout, and app presentation.
- `assets/icons.svg`: original 24px glyphs with a consistent 1.5px stroke.
- `js/os/kernel/`: content ownership, VFS, process lifecycle, action registry, guarded preference storage, and real browser metrics.
- `js/os/entry.js`: shared open/search/theme/mode/copy/download/process/preferences actions and progressive enhancement. Browser reduced-motion preference takes precedence; sound is off by default and uses an optional short Web Audio click after interaction.
- `js/os/shell/`: boot, sessions, app rail, real clock, fuzzy launcher, context menus, task overview, desktop shortcuts, history and persistence.
- `js/os/windows/`: drag, eight-edge resize, focus, minimize/maximize/close, half/quarter snap, tiling, four workspaces, keyboard controls and viewport clamping.
- `js/os/apps/catalog.js`: allowlisted, lazy app loaders. App scopes own cleanup, source leases and event handlers. Import/mount failure restores content and exposes Retry/Classic; retry requests a fresh module URL. Closing an app while loading cancels mounting.
- `js/email.js`: existing EmailJS integration, unchanged. Native validation, one pending send, duplicate prevention, failure draft retention, retry and success-only reset remain.

Persistent state is versioned, guarded localStorage containing preferences/layout/session/icon positions only. Blocked storage falls back to memory. `#os?file=~%2Fprojects%2Fannada&workspace=1` opens that VFS file on workspace 2. Existing section fragments and Classic navigation continue to work.

## Apps

| App | Implemented behavior |
| --- | --- |
| Files | VFS tree, breadcrumbs, back/forward/up, list/grid, selection, keyboard navigation, Space quick look, context actions |
| Terminal | `help`, `ls`, `cd`, `pwd`, `cat`, `tree`, `open`, `grep`, `find`, `whoami`, `neofetch`, `history`, `clear`, `theme`, `contact`, `resume`, `echo`, `man`; quoting, completion, command history, safe/copyable output and real links |
| Packages | Original project list/details, text and exact-tag filters, keyboard-operable stack tags, existing Source actions |
| Modules | Original skill categories and entries, category navigation and direct VFS readers |
| Changelog | Original experience, awards/leadership and education, with original order and native disclosures |
| Documents | Same résumé in an inline viewer, open-in-tab fallback and download |
| Mail | Original form and endpoint, original profile/contact links in Network, copy email, notification only after actual SDK success |
| System Monitor | Sampled frame rate, page uptime, viewport/DPR, language, preferences, browser-reported heap/network values when exposed, live process list and End process |
| Settings | Theme, system/reduced motion, optional sound, replay boot, session switching, shortcut reference and Classic mode |

The terminal is a read-only VFS interface, not an arbitrary JavaScript or operating-system shell. Unsupported commands offer help; it does not execute user code. System Monitor displays unavailable values honestly, and pauses frame sampling while hidden or covered by an active maximized window. Boot captures its values before the lazy scene initializes.

## Add an app or file

Add portfolio content to HTML once. Existing project IDs, skill categories and record selectors generate VFS entries; extend `vfs.js` only for a new content shape. Preserve existing IDs and order. Never hand-copy portfolio prose into app code.

For an app, add an ES module exporting `mount(ctx)` under `js/os/apps`, register its loader/handler in `catalog.js`, and expose its action through the shared registry. Use `ctx.mount` for original content, `ctx.cleanup` for resources, and `ctx.guard` for interaction callbacks. Do not retain duplicated forms or portfolio data. Window/process identity is managed by the shell.

## Verification and feature parity

Playwright and axe-core are development-only external test dependencies, not shipped by the website. Phase 5 uses axe-core for WCAG checks; Lighthouse is an optional external measurement tool. With it available to Node (an existing installation or `NODE_PATH`), run:

```
node tests/phase1.cjs
node tests/phase2.cjs
node tests/phase3.cjs
node tests/phase4.cjs
node tests/phase5.cjs
```

Each suite starts/stops its own local HTTP server. It defaults to installed Edge; use `BROWSER_CHANNEL` for another installed Chromium channel. Phase 1 optionally writes screenshots to an existing `SCREENSHOT_DIR`.

| Original feature | Evidence |
| --- | --- |
| All portfolio copy, order, fields, links, IDs and metadata | Phase 1 static parity; Phase 3 live Classic restoration after all apps |
| Color portrait, favicon and résumé | Phase 1 exact byte comparison |
| Five project URLs, GitHub collection, research/freelance links, social/email/phone links | Exact destination parity; app Source and Network checks |
| Résumé opening/download | Phase 2 and 3 browser download events; Phase 3 viewer target/fallback |
| Awards and leadership | All 19 awards, seven leadership entries and disclosures verified |
| Contact validation and sending states | Native validation plus simulated SDK: pending, duplicate prevention, unavailable SDK, rejection, retry, success, reset and draft preservation |
| Navigation, deep links and saved layouts | Phase 2 window/history/workspace tests; Phase 3 app navigation |
| No JS, blocked storage/CDNs, reduced motion and resize | Phase 1/2 fallback tests; Phase 3 narrow app layouts and system-preference override |
| App failures | Phase 3 failed module load, source restoration, successful retry and Classic escape |

The suites passed at desktop/tablet/phone sizes, including 320px, without JavaScript exceptions in normal flows. Visual checks covered desktop Files, Terminal and Packages plus mobile Files and Settings. Live email delivery is unverified: tests deliberately simulate EmailJS and send no real message. Phase 5 adds the phone shell, accessibility checks and Lighthouse measurements below.

Run the verification suites before publishing changes to the production main branch.


## Phase 4: graph, power-on tour and spatial windows

`js/os/scene/model.js` derives 61 graph nodes (five projects and 56 skills) directly from the VFS. Edges use only existing project tags that exactly match a skill name after trimming/case normalization. It does not infer aliases, skill levels or relationships. Unconnected skills remain arranged by their existing category. Graph buttons expose real names and open the same file handlers as Files/Terminal; arrow keys navigate and Enter opens. Hover/focus and the active file highlight existing relations.

`controller.js` owns the semantic graph buttons, SVG fallback, first-visit tour and lifecycle. `webgl.js` lazily imports the existing vendored Three.js, instancing the nodes and sharing one renderer/canvas with the architecture slab. No runtime dependency was added. `css/scene.css` supplies the graph, intro and Overview presentation.

The first eligible visit offers a native-scroll power-on tour after boot. It labels Data / VFS, Apps, Window manager and Shell, separates those layers, then pushes through the screen. Skip, Escape, Resume, Projects, Contact and Classic are immediately available. It exits automatically after ten seconds, remembers completion using guarded preference storage, and deep links bypass it. Replay it from Settings or the launcher action **Replay power-on tour**. Reduced-motion and low-device visitors bypass the automatic tour; explicit replay retains the static diagram and navigation.

The canvas caps DPR at two and stops continuous rendering when hidden or covered by a maximized window. Reduced motion, narrow screens, reported <=2 CPU threads/GB memory, Save-Data, missing WebGL and WebGL context loss receive static behavior. Nodes remain keyboard-operable; compact layouts show project nodes, while all skills remain available in Modules. Geometry, materials, renderer, observers, listeners and animation frames are disposed on Classic mode. No WebGL context is initialized for low-device/reduced-motion startup.

Workspace changes use brief perspective transitions with opacity-only reduced-motion behavior. Overview (Ctrl+Alt+O) moves the existing windows into inert scaled previews and restores their exact elements on exit. It does not clone portfolio content or forms.

### Phase 4 review

Run the local server above. Open a fresh browser context to see boot and the first-visit tour, or replay it in Settings. Check graph hover/keyboard/open behavior, scroll through the architecture, use the immediate shortcuts, switch workspaces and open Overview. Confirm a Mail draft survives the tour, Overview and Classic mode. Try Ink/Paper and Reduce motion in Settings.

The Phase 4 suite checks exact graph relations, one canvas, DPR, graph keyboard navigation, focus highlighting, maximized/hidden pause, scroll/replay/skip/timeout, first-visit shortcuts, actual-window restoration, workspace changes, draft preservation, renderer teardown, storage/WebGL/device/motion fallbacks and context loss across replay. Existing Phase 1-3 suites continue covering content/asset parity and app features. Contact tests simulate EmailJS; live delivery is not claimed. Phase 5 records local Lighthouse and frame-cadence measurements; these are not guarantees for every physical device.


## Phase 5: phone shell, accessibility and performance

At <=760 CSS pixels or with a coarse pointer, `js/os/shell/mobile.js` provides an application grid, immediate Resume/Projects/Contact actions, one full-screen app at a time, and a bottom navigation bar. Back returns through app history without destroying drafts. Home preserves running processes; App switcher uses the same live previews as desktop. Swipe up on the navigation bar to open it, or tap the button. Search exposes the same command palette. Gestures never intercept content scrolling. Safe-area spacing supports notched screens, and compact layouts disable continuous WebGL rendering.

Keyboard access includes Ctrl/Cmd+K (search), Ctrl+Alt+O (Overview), Ctrl+Alt+Left/Right (workspace), Ctrl+Alt+T (tile), F6 (leave a window for the shell), Tab/Shift+Tab (controls), and Escape (dismiss dialogs/tour). Graph nodes support arrows/Home/End and Enter. Files and Terminal retain their documented navigation. Focus returns after dialogs, covered mobile surfaces are inert, and the intro has labelled roles. Ink/Paper, system reduced motion, forced colors and visible focus remain supported.

The original fonts are now served as WOFF2 with original licenses retained: approximately 156 KB combined instead of 400 KB of TTF. `css/portfolio.css` removes six separate blocking stylesheet requests. App modules remain code-split, and Three.js remains lazy and shared. Graph hit targets use compositor transforms rather than per-frame layout changes. A static startup surface paints before the desktop; Classic view is immediately reachable, and a five-second watchdog reveals the original HTML if entry-module loading fails. No-JS rendering is unchanged.

### Local measurements (29 November 2026)

Measured with Lighthouse in headless Microsoft Edge against the local Python server, cold navigation and default simulated throttling (desktop preset for desktop). This server does not supply production compression/caching, and these are local measurements, not a deployed-site guarantee.

| Entry | Performance | Accessibility | Best practices | SEO | FCP | LCP | Blocking time | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| First visit, desktop `/` | 93 | 100 | 100 | 100 | 0.54 s | 1.19 s | 0 ms | 0.0052 |
| Mobile app entry `/#os?file=@settings` | 100 | 100 | 100 | 100 | 1.10 s | 1.36 s | 0 ms | 0.0001 |

The desktop graph also measured 60.0 animation frames/second over 120 intervals, with a 16.9 ms 95th-percentile interval on this machine. Small measured shifts remain; this is not a claim of zero CLS. Automated WCAG 2/2.1 A/AA checks cover the apps and intro in both themes at 1440/390/320px. Manual/automated keyboard and touch checks cover focus escape, dialog dismissal, launcher, real touch taps/swipes, resize and 720px reflow (the equivalent layout width of a 1440px display at 200% zoom). The test suite also covers the blocked-entry fallback, rendering cadence and CSS bundle freshness. Screen-reader behavior on physical assistive devices and live EmailJS delivery have not been manually tested.

### Release checks

Open the local preview, try the phone app grid and its Resume/Projects/Contact shortcuts, type a Mail draft and switch apps, swipe up on the bottom bar, and switch back to desktop width. Review Ink/Paper, Reduced motion, keyboard shortcuts, Classic view and the power-on tour. All portfolio text, order, links, form endpoints and original image/PDF assets remain sourced from the existing HTML. The production site is https://shloknoval.netlify.app/. Changes are published through the main branch after verification.
