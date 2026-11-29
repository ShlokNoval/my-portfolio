export const navigation = Object.freeze([
  ["~/home", "Home", "classic"],
  ["~/projects", "Projects", "packages"],
  ["~/experience", "Experience", "changelog"],
  ["~/achievements", "Achievements", "changelog"],
  ["~/skills", "Skills", "modules"],
  ["~/about", "About", "about"],
  ["~/education", "Education", "documents"],
  ["~/documents/resume.pdf", "Resume", "download"],
  ["~/contact", "Contact", "mail"],
  ["@terminal", "Terminal", "terminal"],
  ["@settings", "Settings", "settings"],
]);
export function plainName(file) {
  return (
    navigation.find(([path]) => path === file.path)?.[1] ??
    (file.type === "project"
      ? "Projects"
      : file.type === "skill" || file.type === "skill-category"
        ? "Skills"
        : ["award", "leadership"].includes(file.type)
          ? "Achievements"
          : file.type === "experience"
            ? "Experience"
            : file.type === "education"
              ? "Education"
              : file.name)
  );
}
// Read the authored HTML before any app moves its nodes. No authored content mirror.
export function createPresentation(content, vfs) {
  const text = (n) => {
      const read = (node) =>
        !node
          ? ""
          : node.nodeType === Node.TEXT_NODE
            ? node.textContent
            : node.nodeName === "BR"
              ? " "
              : [...node.childNodes].map(read).join("");
      return read(n).replace(/\s+/g, " ").trim();
    },
    q = (s) => document.querySelector(s),
    all = (s) => [...document.querySelectorAll(s)];
  const records = (selector) =>
    all(selector).map((n) => ({
      title: text(n.querySelector("h3")),
      detail: text(n.querySelector(".company,.score")),
      date: text(n.querySelector(".duration,.year")),
      text: text(n),
    }));
  const links = {};
  for (const [name, selector] of Object.entries({
    github: 'a[href="https://github.com/ShlokNoval"]',
    linkedin: 'a[href*="linkedin.com/in/"]',
    email: 'a[href^="mailto:"]',
  })) {
    const a = q(selector);
    if (a)
      links[name] = {
        label:
          name === "github"
            ? "GitHub"
            : name === "linkedin"
              ? "LinkedIn"
              : "Email",
        href: a.getAttribute("href"),
      };
  }
  return Object.freeze({
    hero: {
      eyebrow: text(q("#home .eyebrow")),
      headline: text(q("#home h1")),
      intro: text(q(".home-intro")),
      study: text(q(".home-study")),
    },
    proof: [
      ...all(".win-counts > div").map(text),
      text(q("#education .score")),
    ],
    status: records(".experience-card").find((r) => r.date.includes("Present")),
    availability:
      text(q("#contact .contact-intro > p:not(.eyebrow)")) ||
      text(
        all("#contact p").find((n) =>
          n.textContent.includes("Open for freelance"),
        ),
      ),
    about: all("#about .about-text p,#about .about-copy p").map(text),
    projects: vfs
      .all()
      .filter((f) => f.type === "project")
      .map((f) => ({
        path: f.path,
        title: text(f.node.querySelector("h3")),
        tagline: text(f.node.querySelector(".art-foot")),
        description: text(f.node.querySelector(".project-desc")),
        tags: f.tags,
        links: f.links.map((a) => ({
          label: text(a),
          href: a.getAttribute("href"),
        })),
      })),
    experience: records(".experience-card"),
    education: records("#education .timeline-item"),
    featured: all("#achievements > .awards-list > li").map(text),
    awards: all("#achievements .awards-list > li").map(text),
    leadership: all("#achievements .leadership-list > li").map(text),
    skills: vfs
      .all()
      .filter((f) => f.type === "skill-category")
      .map((f) => ({
        title: f.name,
        items: vfs.list(f.path).map((s) => s.name),
      })),
    links,
    counts: {
      experience: vfs.all().filter((f) => f.type === "experience").length,
      achievements: vfs
        .all()
        .filter((f) => ["award", "leadership"].includes(f.type)).length,
      skills: vfs.all().filter((f) => f.type === "skill").length,
      about: all("#about p").length,
      education: vfs.all().filter((f) => f.type === "education").length,
    },
  });
}
