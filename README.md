# ShlokOS - Phase 2 shell and window manager

Static HTML, CSS and native JavaScript modules. No framework, build step or new runtime package. This branch includes Phases 1 and 2. Dedicated app implementations remain Phase 3; the shared graph remains Phase 4; the phone shell and final accessibility/performance pass remain Phase 5. Stop for review after Phase 2.

## Run and review

From the repository root run `python -m http.server 8001 --bind 127.0.0.1`, then open http://127.0.0.1:8001/ . Use HTTP rather than opening the HTML file directly because ES modules require a server. The default page opens ShlokOS. Use `?view=classic` to load Classic directly. The Ink/Paper button exercises the shared theme action. With JavaScript disabled, content/navigation/downloads remain available, and the contact section provides its existing email link.

Review the full content in its original order, both themes, résumé download, disclosures and contact form. Avoid sending a real message just to inspect the form. The desktop supports boot/session selection, floating windows, four workspaces, launcher search, source-backed content readers, and an always-available Classic switch. The Developer session opens Files and Terminal containers; the terminal intentionally reports that its command handler is not loaded until Phase 3.

## Single source of truth

`index.html` remains the only authored portfolio content. The VFS derives names, text, stack tags, links and file identity from existing DOM nodes. There is no JSON copy of the portfolio. Original image/PDF bytes and metadata are preserved. Baseline: commit `7c9269e`.

`content.mount(node, target)` temporarily reparents an original node with a location marker; `restore`/`restoreAll` return it to its exact position. Nested/overlapping mounts are rejected. Future overview apps must derive their navigation from VFS references instead of mounting a parent collection concurrently with a child detail. Contact always has one live form instance. Apps must restore leased content before destroying their containers, including on errors.

## Modules

- `css/tokens.css`: Paper/Ink palette, local fonts, spacing, radius and motion tokens.
- `css/classic.css`: semantic, responsive Classic presentation. The earlier CSS and scene files remain in Git but are not loaded by Phase 1.
- `assets/icons.svg`: original 24px symbols, consistent 1.5px stroke.
- `assets/fonts`: IBM Plex Mono, Instrument Sans and Instrument Serif from the official Google Fonts repository, with OFL licenses. No remote font requests.
- `js/os/kernel/content.js`: source references and reversible mounting.
- `js/os/kernel/vfs.js`: path lookup, relative resolution, ordered listing/search, derived metadata and handler IDs.
- `js/os/kernel/processes.js`: monotonically allocated PIDs; running/minimized/killed lifecycle; single live process per file; focus, workspace membership and subscriptions. No windows are opened in Classic mode.
- `js/os/kernel/actions.js`: one registry with duplicate/unknown-action guards.
- `js/os/kernel/storage.js`: versioned preferences; safely degrades if storage is blocked or malformed. Contact drafts are not persisted.
- `js/os/entry.js`: exported `kernel`, shared open/search/theme/mode/copy/download actions, Classic navigation and legacy-fragment handling. The mode action owns reversible OS/Classic switching.
- `js/email.js`: existing EmailJS validation, sending, duplicate prevention, failure/retry and success behavior, unchanged.

## Extend later

Add portfolio content in HTML once. New `.project-detail[id]` nodes are automatically indexed under `~/projects/<id-without-project-prefix>`. Skill groups and record entries preserve source order and use stable positional paths for this frozen baseline. Other file types belong in the VFS adapter. Do not hand-copy content into app modules.

Add a future app as an ES module in `js/os/apps/`, bind its handler ID through the shared open action, and use `processes.open` for instance identity. Add actions once to the registry, then let UI, terminal and shortcuts invoke them. Do not add independent navigation or submission paths to each app. Window positioning, layout persistence, URL-based OS routing and keyboard management are implemented in the Phase 2 shell/window-manager modules.

## Verification

`tests/phase1.cjs` uses Playwright as a development-only external test dependency; it is not shipped or imported by the website. With Playwright available to Node (via an existing installation or `NODE_PATH`), run `node tests/phase1.cjs`. The test starts/stops its own local static server. It defaults to installed Edge; set `BROWSER_CHANNEL` for another installed Chromium channel. Set `SCREENSHOT_DIR` to an existing directory to save review images.

Checks cover ordered static text, all content links/IDs/metadata, original image/PDF bytes, 1440/820/390/320px layouts, VFS lookup and search, handler mapping, process lifecycle, reversible mounting with draft retention, shared actions, résumé download, legacy fragments, no-JavaScript content, blocked external CDNs/storage, reduced motion and 720px reflow. Contact states use a simulated EmailJS SDK; no email is sent. Live email delivery is unverified. Full OS accessibility and Lighthouse targets remain Phase 5 acceptance work.

## Phase 2 behavior

- `js/os/shell/shell.js` owns the rail, real clock, boot/session picker, launcher, context menus, desktop shortcuts and task overview. Boot is at most two seconds and is skipped by a key/click. Deep links bypass it. No GPU probe is performed: boot truthfully reports WebGL as not initialized until the later scene phase.
- `js/os/windows/manager.js` owns focus stacking, PID-backed windows, pointer drag, eight resize edges/corners, minimize, maximize/restore, close, half/quarter snapping, tiling toggle and workspace assignment. Window/tab focus is contained with F6 as the explicit exit to the shell. Dialogs use native modal semantics and Escape.
- `js/os/shell/ui.js` shares DOM/icon/focus helpers. `css/os.css` styles shell chrome using the Phase 1 tokens. No new runtime dependency.
- `#os?file=~%2Fprojects%2Fannada&workspace=1` opens that VFS file in workspace 2. Browser history opens the focused file. Existing valid section fragments resolve to their OS readers; Classic retains native fragments.
- Layout, session, theme and shortcut coordinates share versioned guarded localStorage. Contact fields are never persisted to storage. Reload restores saved windows, clamps their geometry, and focuses the URL target. Blocked storage uses in-memory state.
- Full-content readers lease original source nodes. Opening a nested item restores/closes a reader that owns its ancestor first; the portfolio itself is never cloned. Switching to Classic restores every leased node before removing shell containers, preserving live form drafts. The résumé uses an inline PDF frame plus a download action referencing the same original file.
- Generic Files lists and full-content reader adapters make existing content reachable now. They are not the finished Phase 3 Files/Packages/Modules/Changelog/Mail applications. No fake app functions, synthetic metrics, sounds or background 3D were added.
- System menu includes session switching, theme, tiling, open windows, shortcuts and Classic view. Settings as a dedicated app, a command-capable terminal, full file navigation, fuzzy command refinements, graph/intro, depth overview, and phone gestures are later phases.

## Phase 2 review and verification

Run `node tests/phase2.cjs` with the same external Playwright setup as Phase 1. It starts its own static server. `node tests/phase1.cjs` now checks Classic at `?view=classic` and still verifies the original frozen baseline.

Phase 2 checks cover detected boot values and skip, recruiter layout, drag/resize/maximize/minimize/close, snap, workspace movement, one-instance behavior, launcher, persisted multi-window restore, deep links, source-ownership conflicts, contact draft retention across mode switches, simulated failure/retry/success, PDF download, keyboard escape, saved desktop positions, blocked storage, and viewport changes at 1440/820/390/320px. Live email delivery remains unverified.

Review recruiter and guest sessions, move and snap windows, use Ctrl/Cmd+K, switch workspaces, return to Classic, and inspect that content remains intact. Terminal commands and polished apps are deliberately deferred to Phase 3. Basic narrow-screen clamping is present; the requested phone-style shell belongs to Phase 5.

Nothing is deployed by this phase. Stop for review before Phase 3.
