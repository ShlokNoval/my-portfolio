# ShlokOS - Round 2, Pass 2 review

This branch completes revision sections 1-7. Pass 2 replaces the graph wallpaper with a quiet tracking simulation and adds Tracker, Oscilloscope and Plain choices in Settings. Nothing from this revision has been pushed or deployed.

## Run

Run `python scripts/build_styles.py` after changing authored CSS. The generated `css/portfolio.css` is committed so the site still serves as static HTML/CSS/native ES modules without a framework build or new runtime library.

Run `python -m http.server 8002 --bind 127.0.0.1` and open http://127.0.0.1:8002/. Classic is directly available at `/?view=classic`.

## Current behavior

- Navigation uses Home, Projects, Experience, Achievements, Skills, About, Education, Resume, Contact, Terminal and Settings. The 192px rail starts expanded. Its compact option keeps text labels visible and remembers the choice. System Monitor and the window list are available in the system menu/search. Files is removed from navigation/search; legacy root/Files links redirect to Home/Projects.
- Window title bars show plain section names. Resume download, Contact and Classic remain visible in the status strip, with equivalent quick actions in modal dialogs. Mobile has labelled Home, Projects, Experience, Contact and More tabs.
- Home is generated from existing HTML at startup: hero copy, study line, the first (most recent) Present role, existing win/CGPA proof points, source-derived counts, links and availability. Both Present roles remain intact in Experience. No portfolio facts are authored in JavaScript.
- Guest starts with Home. Recruiter starts with Home and Resume; Developer with Home and Terminal. Home is focused. Returning visitors use their saved session and skip boot/login. Direct links still open their destination. Boot lasts at most two seconds; Enter accepts the default session. The optional power-on tour is replayable from Settings but no longer interrupts normal entry.
- Terminal offers direct commands and clickable chips, with no filesystem commands or path prompt. Type `help`, `about`, `projects`, `project`, `experience`, `achievements`, `skills`, `education`, `resume`, `contact`, `github`, `linkedin`, `email`, `home`, `theme` or `clear`. All work without arguments. `project 1` / `project annada` show details; `achievements all` includes awards and leadership, with overflow entries in an expandable group. Tab completion, inline suggestions and history remain available. Unknown commands suggest a correction.
- Achievements preserves featured wins, More awards & certifications, and Leadership & community in collapsible groups. Window body copy is at least 15px sans-serif; terminal/chrome uses mono.
- Contact still sends through the existing EmailJS service and template. The OS reports service acceptance, not proven inbox delivery. Pending/failure messages and drafts are preserved. Classic's original form code and feedback remain unchanged.

- Tracker is the default: 220 particles and 18 tracked targets on desktop, reduced to 150/12 on constrained devices. Targets acquire/release periodically with corner brackets, crosshairs and 60-position trails. The nearest tracked target receives an orange two-digit ID. Pointer movement gently influences particles; desktop clicks and new windows emit subtle rings. No portfolio content is read or printed by the wallpaper.
- Settings remembers Tracker, Oscilloscope (slow Lissajous traces) or Plain. DPR is capped at 2 (1.5 on constrained devices). Rendering pauses for hidden tabs, covering maximized/mobile windows and the optional tour; reduced motion paints a static frame. Missing/lost canvas uses a static CSS fallback. Plain stops rendering.

## Content and architecture

`index.html` remains the only authored portfolio source. The original HTML, `css/classic.css`, `js/email.js`, portrait, favicon and PDF are unchanged from the deployed baseline. Apps mount original nodes and restore them on exit; Home and Terminal use a generated presentation derived from those nodes before mounting. No independently authored portfolio data is introduced.

- `js/os/kernel/`: original content ownership, VFS, process manager, guarded storage and action registry. `presentation.js` derives the plain navigation map and presentation fields; `commands.js` provides the terminal command list and computed count.
- `js/os/shell/`: labelled rail/status strip, search, sessions, dialogs and mobile tabs.
- `js/os/windows/`: window lifecycle, geometry, focus, snapping and responsive layout.
- `js/os/apps/`: lazy app modules. Home is a generated view; other content readers preserve source ownership. Add a module through `catalog.js` and a plain navigation entry through `presentation.js`.
- `js/os/scene/`: `wallpaper.js` owns the persistent Canvas 2D tracker/oscilloscope renderer; `controller.js` coordinates preferences, lifecycle and desktop interactions. `tour.js` lazily creates the existing architecture tour in a temporary WebGL canvas only during replay, then disposes it. Wallpaper rendering pauses during the tour. Neither new renderer reads portfolio content. Historical graph modules are no longer imported by the scene controller.
- `css/revision.css`: OS-only revision styles. Classic selectors and source styles are not changed. `scripts/build_styles.py --check` verifies the generated stylesheet is current.

## Verify

External development-only tools: Playwright with Edge and axe-core. They are not deployed as runtime dependencies. With those available through `NODE_PATH`, run:

```
python scripts/build_styles.py --check
node tests/phase1.cjs
node tests/revision-pass1.cjs
node tests/revision-pass2.cjs
```

The phase1 suite verifies frozen content/links/metadata/assets, no-JS Classic, storage/CDN failures and original contact states. The revision suite checks labelled navigation, Home text/counts, session layouts, returning flow, terminal commands/completion/history/download, honest contact acceptance/failure handling, Classic restoration, keyboard/reduced-motion behavior, and WCAG 2/2.1 A/AA checks in both themes at 1440, 390 and 720 CSS pixels (200%-zoom-equivalent reflow from 1440px).

The Pass 2 suite checks numeric-only wallpaper text, adaptive counts/DPR, pointer locking and ripples, target reacquisition, all three preferences and persistence, hidden/maximized/reduced-motion pauses, no-canvas/blocked-storage fallbacks, tour teardown, both-theme accessibility and Classic restoration. Local browser cadence measured about 60 fps (95th-percentile frame interval 16.8 ms); this is a local observation, not a guarantee for every device. Tracker in both themes, Oscilloscope and Settings were visually reviewed.

Earlier phase2-5 scripts record the previous interface contracts (Files, filesystem terminal, old labels/session layouts). They are historical tests, superseded for deliberately changed behavior by `revision-pass1.cjs`; they are not represented as passing against this revision.

## Acceptance status

| # | Result | Evidence / limitation |
| --- | --- | --- |
| 1 | Pass | Rail and desktop labels remain visible; mobile tabs are labelled. Compact rail retains labels. |
| 2 | Pass | Plain section names in navigation, search and window titles; paths/PIDs removed from those surfaces. Technical process information remains in System Monitor only. |
| 3 | Pass, automated proxy | Home includes the original identity/intro and immediate Resume/Projects/Contact actions; boot + Enter reaches Home within 10 seconds. No real stranger usability study was performed. |
| 4 | Pass | Wallpaper has no portfolio text or project names; canvas text is restricted to two-digit tracking IDs. |
| 5 | Pass | Every listed terminal command runs without arguments; no filesystem command or path prompt is exposed. |
| 6 | Pass for tested behavior | Browser download verified; original link destinations preserved. Contact pending/failure/service acceptance are simulated, and no real email was sent. Service acceptance is not described as confirmed delivery. |
| 7 | Pass for tested coverage | 390px and 720px reflow, keyboard, reduced motion, both themes, no JS exceptions and no automated WCAG violations. Physical assistive-device testing was not performed. |
| 8 | Pass | Classic HTML/CSS/form source unchanged, original content/assets verified, temporary OS grouping and status adaptations restore cleanly. |

## Review decisions

Review Settings > Wallpaper in both themes. Minimize windows to inspect the tracker, move the pointer, click empty desktop space, and compare Oscilloscope and Plain. Try reduced motion and a narrow viewport. Classic remains unchanged, including its Work / Journey / Wins header, as requested. No design decision is pending; this revision is stopped for review before any push.
