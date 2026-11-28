# Shlok Ravi Noval · Portfolio redesign brief

## ShlokOS Phase 3 - current branch

Phase 3 implements the lazy-loaded apps over the existing VFS and shared actions. Content remains frozen at `7c9269e`; the original HTML and asset files remain authoritative. See README and `tests/phase3.cjs` for app behavior and feature-parity evidence. Stop for review before Phase 4. No production push is part of this phase.

## ShlokOS Phase 2 - current branch

Phase 2 adds the shell/window manager on the frozen Phase 1 content source. The latest user instruction explicitly requires stopping after Phase 2 for review; do not continue through all remaining phases automatically. See README for implemented behavior, tests and deferred app/mobile/3D work. No production deployment is authorized for this phase.

## ShlokOS Phase 1 - current branch

The user's ShlokOS brief supersedes the earlier directions below. Content is frozen at `7c9269e`; existing HTML remains authoritative. Phase 1 implements tokens, self-hosted fonts, custom SVG icons, VFS/process/action foundations and Classic view only. See `README.md` for architecture and verification. Stop for review before Phase 2. No production deployment is part of Phase 1.

## Current revision · software developer portfolio

This section is the current implementation and takes precedence over the historical workstation brief below. The latest user request replaces the sidebar with a full-width, colorful, scroll-driven portfolio.

- Home remains the entry point. Its locally bundled Three.js 0.187.0 scene is a beveled code-bracket sculpture in cobalt, lilac, coral and lime. The transparent scene is part of the page composition. Desktop scrolling changes its position, size and rotation; it fades into the margins while reading later sections. Mobile anchors it within the home section.
- Five featured projects remain: Annada, AgriCredX, AEGIS, IP-Shakti and AuditForge. Their titles, descriptions, technology lists and repository URLs are preserved from the preceding revision. Each has its own colored presentation and scroll-responsive CSS 3D artwork. “View all projects” opens the GitHub repository collection. The earlier 16-project explorer is retired; old missing project fragments resolve to Work.
- The user's latest message calls the fifth project “OrbitForge”; the existing verified entry and repository are AuditForge. Preserve that established identity unless the user supplies a replacement.
- Identity emphasizes software development, AI and full stack. The degree is CSE (Computer Science Engineering), fourth year. The supplied résumé retains 9.15 CGPA and expected completion in early 2027. The user directly supplied the current totals: seven hackathon wins and six competition wins. These totals appear at Home and Achievements.
- The original color portrait, five experience entries, 19 award entries, seven leadership entries, education and skills remain. Detailed awards and leadership use native disclosures. The research link opens the actual particle-tracker repository.
- Navigation is an inline sticky masthead and a collapsible mobile menu. Sections enter with a short reveal. The visible Pause motion / Enable motion button was removed at the user's request. The operating system reduced-motion preference pauses the scene, section reveals and project/portrait scroll effects, with a static sculpture anchored to Home; changes to that preference are respected while the page is open. Content remains readable without JavaScript; unavailable WebGL falls back to CSS artwork.
- Contact keeps one form and the existing EmailJS service/template integration. Native validation, pending state, duplicate-submit prevention, failure/retry draft retention and success-only reset remain. The résumé is served locally at `assets/shlok-noval-resume.pdf`.
- Architecture remains semantic HTML, two local stylesheets and vanilla JavaScript. `js/main.js` owns navigation, reveal and scroll effects plus shared motion state; `js/home.js` owns the WebGL scene; `js/email.js` owns contact delivery. Three.js is vendored with its license; no build step is required. Serve the repository as static files.

Validation for this revision: headless Edge checks passed at 1440, 820, 390 and 320 pixels, plus a 720-pixel reflow viewport with external CDNs blocked. Checks covered exact preservation of all five featured entries, no horizontal overflow in every section, home entry, animated and paused frames, project scroll transforms, anchors/history/mobile keyboard menu, legacy fragments, 19 awards, seven leadership entries, color portrait, contact draft retention across resize, and the local résumé PDF. Contact validation, missing SDK, pending/duplicate submission, rejection, retry and success passed using a simulated SDK; no real message was sent. Reduced motion, unavailable WebGL and no-JavaScript navigation/content also passed. Live email delivery remains unverified.

The latest copy cleanup replaces em dashes in website copy and metadata with ordinary hyphens. The résumé PDF and vendored library source are unchanged.

## Current handoff prompt

> Read the current revision above and inspect the checkout before changing anything. Continue the full-width software-developer portfolio with a clear Home entry, five distinct featured projects and a GitHub collection link. Keep the verified project facts, résumé, color portrait, CSE degree, seven hackathon wins and six competition wins. Preserve responsive navigation, ordinary native scrolling, reduced-motion behavior and all contact-form states. Use the existing static architecture and local Three.js dependency. Inspect desktop and phone rendering and test interactions before delivering changes. Treat the older workstation specification below as historical context, not a request to restore its sidebar or full project explorer.

## Historical brief · initial workstation proposal

The material below records the original audit and first design direction. Its project counts, entry point, asset inventory and visual direction describe the earlier checkout; the current revision above supersedes them.

## Prompt to paste

> Read `PORTFOLIO-REDESIGN.md` and inspect the current checkout. Redesign my portfolio as the research workstation described here. Make my name, my flagship project Annada, my résumé, and a way to contact me immediately discoverable. Give all 15 projects a browsable index. Build one distinctive depth effect drawn from my particle-tracking work. Keep the portfolio usable as an ordinary static website on desktop, phone, and keyboard.
>
> Work on a new local branch from my current checkout, respecting any existing edits. Record the current content, destinations, form behavior, and representative screenshots before changing the UI. Implement the redesign in the existing HTML, CSS, and vanilla JavaScript. Complete a working vertical slice with the real Annada entry, then carry the same design through the full portfolio. Preserve my project facts and working integrations. Inspect the rendered result at desktop, tablet, and phone sizes, run the checks below, and fix regressions. Deliver the local implementation with a concise record of what passed, screenshots reviewed, and anything that still needs live verification. Leave publishing to me.

## What is in the checkout

Audited 27 November 2026 on local `main` at `9a5889b`. Recheck the working tree before implementation. If Shlok has added projects or changed copy since this baseline, carry those changes forward. [Source snapshot](https://github.com/ShlokNoval/my-portfolio/tree/9a5889b28d473347ab9d8cf9b42824b9c296c975)

| Source | What it owns today | Consequence for the redesign |
| --- | --- | --- |
| `index.html` | The full portfolio, in reading order. Includes SEO, Person JSON-LD, social previews, SVG intro, hero, six named sections, freelance CTA, contact form, footer, script tags and inline EmailJS initialization. | Keep the content in semantic HTML. A visitor, search engine, or browser Find should be able to read the work on initial load. |
| `css/style.css` | One stylesheet with repeated base, card, navigation and breakpoint rules. Dark backgrounds, orange radial gradients, reveal states, simulated cursor, card tilt, spotlight and portal styling. | Replace the overlapping presentation rules as each component moves. Keep one breakpoint rule set for navigation and one owner for each transition. |
| `js/main.js` | Preloader, optional Lenis smooth scrolling, magnetic links, card spotlights and the wheel/touch-driven SRN portal. The portal locks document scrolling and temporarily stops Lenis. | Remove the entrance and its lock, listeners and animation loops together. A fresh visit or direct contact link should work immediately. |
| `js/dna.js` | Full-viewport 2D canvas helix, section and card reveals, parallax, active section observer, hash-link interception, typewriter, reading progress, pointer effects, card tilts and hamburger toggle. | Move navigation responsibilities before retiring this script. It dereferences canvas, hero and cursor elements directly. Removing only the markup can break later setup in the file. |
| `js/email.js` | On DOM ready, binds the contact form, invokes EmailJS and updates button, status and field values. | Keep one form instance, one SDK initialization and one submit listener. Restyle the actual form in place. |
| `assets/profile.png`, `assets/favicon.ico` | Portrait and favicon. The checkout supplies no project screenshots, résumé PDF, 3D models or research measurements. | Use the real portrait at Profile and the existing remote résumé. Draw the research illustration procedurally and identify it as illustrative. |
| `README.md`, `.vscode/settings.json` | A one-line project heading and an editor preference. | There is no package manifest, bundler, backend, automated test suite or deployment workflow in this checkout. Serve the repository root as static files. |

The browser loads Lenis 1.1.2, then `main.js`, then `dna.js`. It loads the EmailJS v3 browser SDK (`emailjs-com@3`), runs the inline public-key initialization, and then loads `email.js`. Typography and icons currently come from Fontshare (Cabinet Grotesk and Satoshi), Google Fonts (Inter), and Font Awesome 6.5.0. React, Firebase, CUDA and similar names in the entries describe Shlok’s work. They are not runtime dependencies of this portfolio.

**What a visual rewrite can accidentally break.** Both local animation scripts write inline transforms to overlapping elements. The portal schedules frames through both its render function and an outer loop. The helix callback reschedules itself even when the visibility handler changes its enable flag. The current stylesheet moves navigation offscreen through 992 px, while the actual hamburger appears at 768 px. Treat these as source-level reasons to simplify animation ownership and explicitly test tablet navigation. The existing section observer and scrolling effects assume the document is the scrolling surface.

## Content and behavior to carry forward

- **Identity and history.** Keep the real portrait, full name, AI/ML focus, JNEC/MGM University bio, all three education records with their dates and scores, and the two internships with their existing dates, locations, responsibilities and stacks. The typewriter contains the six-time hackathon winner and IIT Hyderabad details. Put these facts in readable text. Preserve time-sensitive wording as supplied or flag it for Shlok to update.
- **Work.** Annada is the flagship. Seven projects have repository links: GreenLink, Innovate Hub, ArthaSathi, DivyaDrishti, Campus Issue Reporting System, DevMate, and Tathya. The eight description-only entries are Annada, 2D Particle Tracker, Startup Idea Validator, Student Test Application, Paper Shredding Machine, Microplastic Visualizer, Talent Forge, and WikiAgent. Carry the exact titles, descriptions, stacks and supplied URLs from the live checkout. Show a repository action only where a destination exists. Never infer metrics, authorship, screenshots, outcomes or demo URLs.
- **Skills.** Carry every item in Languages, Frameworks, AI / ML / GenAI, Cloud & APIs, Web & UI, Tools and Soft Skills. A compact definition list will scan better than a wall of pills.
- **Navigation.** Support the existing fragments `#about`, `#education`, `#experience`, `#skills`, `#projects` and `#contact` on direct load, refresh and internal navigation. Keep the freelance/collaboration invitation and its path to Contact. Preserve footer destinations, external GitHub, LinkedIn and Instagram profiles, plus `mailto:` and `tel:` actions.
- **Résumé and metadata.** Keep the external PDF destination `https://shloknoval.github.io/Resume/resume.pdf` and the user’s ability to open or download it. Keep the title, description, author, robots, social metadata, Person JSON-LD, portrait and favicon. The metadata currently references the user-site root. Verify the actual public URL before changing that value. Use relative paths for local assets so a repository subpath works.
- **Contact.** Keep `#contact-form`, `#submit-btn`, `#form-status` and required fields named `name`, `email`, `message`, including native email validation. Use the existing public-key initialization and `emailjs.sendForm("service_ey6jkd4", "template_c2imz39", form)`. Show pending feedback, prevent a duplicate send while pending, reset only on success, and retain entries for retry on failure. Provide visible labels and announce status changes. When the SDK is unavailable, preserve the draft and offer the existing email link.

## Design direction · a research workstation

Imagine opening Shlok’s project browser midway through a review. **Annada is already open.** His full name and role identify whose work this is. The project list is in reach. A reviewer can read the project and open the résumé without first learning how the interface works. The OS quality comes from a persistent index, clear selection and a detail pane that responds to it.

| Surface | Desktop composition | Phone composition |
| --- | --- | --- |
| Masthead | Small SRN mark, full name and short role on the left. Résumé and Contact as legible text actions on the right. | Name, role, and both actions wrap cleanly. Use a real Sections button for the six section links. |
| Work | A narrow section rail, project index, and one generous reading pane. At entry, show Annada’s name, what it does for farmers, and its stack. A thin orange rule marks the selected row. Selecting GreenLink replaces these details and exposes its actual repository link. | A single document. Project rows expand inline, with Annada open initially. Keep the selected title in view and allow the next row to be reached with a thumb. |
| Profile and record | Profile uses the real portrait and bio. Set experience and education as chronological entries with aligned dates. Keep the seven skill groups as titled lists. | Use the same headings, order and anchors in one column. Dates sit alongside or above the entry according to available width. |
| Contact | End with the freelance invitation, form, and direct alternatives. Give labels, text entry and submission feedback ample room. | Use native inputs with readable text, full-width actions, and a layout that accommodates the on-screen keyboard. |

**Palette and type.** Use a warm paper workspace (#F4F1E9), ink (#191A18), a graphite navigation rail (#252724) and sparing oxide orange (#A33B16) for selection and focus. Treat fine dividers as alignment aids. Keep readable body text around 16–18 px and limit descriptions to roughly 65 characters per line. Reuse Cabinet Grotesk for the name and project titles, Inter for prose, and system monospace for dates and technical labels. Give Annada generous space. Let the index be dense. The requested exclusions are gradient backgrounds, neon haze, glass panels, fake terminal logs, decorative window controls, invented status counters and stock AI copy.

**Signature interaction.** Use the 2D Particle Tracker from Shlok’s IIT Hyderabad work. In its detail pane place two small monochrome image planes at a shallow angle. Mark a point on each plane and connect their projected positions with a single orange displacement arrow. A labeled “Separate frames” range input changes the distance between planes so a visitor can see how two observations relate. Keep the geometry schematic, with a short “Illustrative tracking frames” caption. A single flattened overlay conveys the same idea on small screens or with reduced motion. Implement with HTML/CSS transforms and lightweight 2D drawing. It needs no model download, continuous rendering, simulated data feed or WebGL runtime. Use a still version beside the IIT research entry to cue discovery.

## Implementation sequence

1. **Record the baseline.** Inspect the current branch and working changes. Serve the repository from its parent directory (for example, `python -m http.server 8000 --bind 127.0.0.1` from the parent, then visit `/shlok-portfolio/`). Capture representative screens and extract current section IDs, project titles, stacks, outbound hrefs, form field names and metadata for comparison. If an external service cannot be exercised, record the limit.
2. **Build the document first.** Keep one authoritative HTML entry per project with a heading, description, stack and optional repo link. Provide an index of ordinary fragment links pointing to stable project IDs such as `#project-annada`. Put all articles in document flow by default. Arrange the six existing sections around a single `main` with Work first and Profile, Experience, Education, Skills and Contact below. Keep the real form in the document throughout.
3. **Enhance the explorer.** On wide screens, CSS Grid positions the section rail, index and reading pane. JavaScript progressively selects one article after initialization. Synchronize the selected row, URL fragment and article on load and Back/Forward. On narrow screens reveal content next to its row with an accessible disclosure and the same underlying article. Keep section navigation independent of project selection. Resizing must retain the selection and any contact draft. Make hidden articles’ controls unfocusable and provide visible focus on each action.
4. **Retire old effects with their dependencies.** Make a small UI controller for project selection and section navigation. Isolate the tracking illustration’s drawing and input. Keep EmailJS in its existing integration file. Native document scrolling, text links, a system pointer and a visible focus ring are the defaults. Remove previous effects and their event listeners as the replacement becomes usable. Keep content visible when scripts, fonts, icons or drawing support fail.
5. **Review the real result.** Inspect the rendered layout with Annada, a linked project, the tracker and Contact selected or in view. Correct text wrapping, alignment, unused space, mobile reading order and focus movement. Compare against the acceptance checks before handing it back.

## Acceptance checks for the implementation

| Exercise | Passing result |
| --- | --- |
| Content comparison | All 15 current projects and seven repository destinations match baseline, including Annada’s flagship treatment. All education, experience, skill items, portrait, contact actions, résumé and metadata survive. Any newer checkout content is accounted for. |
| Navigation and history | Paste each existing section hash into a new tab. Open a specific project by link, switch between two projects, refresh and use Back/Forward. URL, current item and visible heading agree. Menus work at tablet sizes and the sticky header clears target headings. |
| Accessibility and layout | At 390, 820 and 1440 CSS pixels, navigate Work → project → résumé → Contact. Repeat with keyboard alone, at 200% zoom, and with reduced motion. Check visible focus, accessible control names, line lengths and overflow. No pointer gesture or animation completion is required to read any section. |
| Degraded loading | Disable JavaScript and read all projects, find the résumé and use the direct email link. Block external fonts, icons, Lenis and EmailJS individually. Core navigation stays usable. With JS active and EmailJS blocked, form data survives with clear feedback. |
| Contact contract | With a stubbed SDK, exercise empty/invalid fields, a pending request, repeated submit, resolution and rejection followed by retry. Exactly one call per submission, correct field names, pending button restored, success clears, failure preserves input. Distinguish mocked behavior from actual delivery. |
| Performance and hosting | Load from a repository subpath, inspect local requests for 404s and console errors, and resize several times. The illustration should draw only on input or layout changes. Check the external PDF and repo destinations separately from local asset loading. |

**Evidence from this audit.** All three JavaScript files passed `node --check`. A static HTML inventory found all local asset references and internal fragment targets present, with unique IDs. An in-memory EmailJS stub exercised the existing pending, success/reset and rejection/no-reset paths. Browser rendering, live delivery and external destination availability were outside these checks.

## Model for the implementation pass

Use **GPT-6.2 Astra with Extra High reasoning**. The local Codex model catalog lists Astra and supports `xhigh`; the saved default at the time of the audit was already `gpt-6.2-astra` with `ultra`. Extra High is my choice for this compact, coupled redesign: the same model can carry a visual decision from markup through interaction and regression review. Open a new chat in this project and paste the prompt at the top. [OpenAI model and reasoning guide](https://learn.chatgpt.com/docs/models)

## Implementation review · 27 November 2026

Implemented on `codex/research-workstation`. Includes the section rail, responsive project explorer, Annada illustration, particle frame control, full profile and career record, and labeled contact form.

Headless Microsoft Edge checks passed at 1440, 820 and 390 CSS pixels for project selection, direct links, Back/Forward, refresh, keyboard activation, mobile menu dismissal and contact states. All 15 projects, descriptions, stacks, career entries, skills and external destinations were compared with the original commit. The résumé PDF and seven repository links returned HTTP 200. JavaScript-disabled reading, blocked external resources, reduced motion and a 720-pixel reflow viewport also passed. Local resources loaded successfully with no uncaught browser exceptions.

Contact tests used a simulated EmailJS SDK and covered validation, pending state, duplicate submission, failure, draft retention, retry and success reset. Actual inbox delivery remains a live verification step. Mobile checks used browser emulation. The 720-pixel check represents the available width at 200% zoom on a 1440-pixel display.

Preview by serving the repository's parent directory with Python's HTTP server on port 8000, then visit http://127.0.0.1:8000/shlok-portfolio/. Test scripts and before/after screenshots are in C:/Users/shlok/AppData/Local/Temp/shlok-portfolio-qa.
