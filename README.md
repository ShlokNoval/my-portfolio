# ShlokOS - Phase 1 foundations

Static HTML, CSS and native JavaScript modules. No framework, build step or new runtime package. This branch implements Phase 1 only; the desktop shell, app windows and 3D graph are later phases.

## Run and review

From the repository root run `python -m http.server 8001 --bind 127.0.0.1`, then open http://127.0.0.1:8001/ . Use HTTP rather than opening the HTML file directly because ES modules require a server. The visible page is Classic view. The Ink/Paper button exercises the shared theme action. With JavaScript disabled, content/navigation/downloads remain available, and the contact section provides its existing email link.

Review the full content in its original order, both themes, résumé download, disclosures and contact form. Avoid sending a real message just to inspect the form. There is no boot sequence, session picker, window manager, terminal or OS-mode switch yet.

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
- `js/os/entry.js`: exported `kernel`, shared open/search/theme/mode/copy/download actions, Classic navigation and legacy-fragment handling. OS mode explicitly reports unavailable until implemented.
- `js/email.js`: existing EmailJS validation, sending, duplicate prevention, failure/retry and success behavior, unchanged.

## Extend later

Add portfolio content in HTML once. New `.project-detail[id]` nodes are automatically indexed under `~/projects/<id-without-project-prefix>`. Skill groups and record entries preserve source order and use stable positional paths for this frozen baseline. Other file types belong in the VFS adapter. Do not hand-copy content into app modules.

Add a future app as an ES module in `js/os/apps/`, bind its handler ID through the shared open action, and use `processes.open` for instance identity. Add actions once to the registry, then let UI, terminal and shortcuts invoke them. Do not add independent navigation or submission paths to each app. Window positioning, layout persistence, URL-based OS routing and keyboard management belong to Phase 2.

## Verification

`tests/phase1.cjs` uses Playwright as a development-only external test dependency; it is not shipped or imported by the website. With Playwright available to Node (via an existing installation or `NODE_PATH`), run `node tests/phase1.cjs`. The test starts/stops its own local static server. It defaults to installed Edge; set `BROWSER_CHANNEL` for another installed Chromium channel. Set `SCREENSHOT_DIR` to an existing directory to save review images.

Checks cover ordered static text, all content links/IDs/metadata, original image/PDF bytes, 1440/820/390/320px layouts, VFS lookup and search, handler mapping, process lifecycle, reversible mounting with draft retention, shared actions, résumé download, legacy fragments, no-JavaScript content, blocked external CDNs/storage, reduced motion and 720px reflow. Contact states use a simulated EmailJS SDK; no email is sent. Live email delivery is unverified. Full OS accessibility and Lighthouse targets remain Phase 5 acceptance work.

Phase 1 does not publish to Netlify. Stop for review before Phase 2.
