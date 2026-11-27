(() => {
  const navigation = document.getElementById("section-nav");
  const menuButton = document.getElementById("sections-toggle");
  const motionButton = document.getElementById("motion-toggle");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const mobileNavigation = matchMedia("(max-width: 760px)");
  let paused = reducedMotion.matches;

  function setMotion() {
    document.body.dataset.motion = paused ? "paused" : "running";
    window.portfolioMotionPaused = paused;
    motionButton.setAttribute("aria-pressed", String(paused));
    motionButton.textContent = paused ? "Enable motion" : "Pause motion";
    window.dispatchEvent(
      new CustomEvent("portfolio-motion", { detail: { paused } }),
    );
    updateScrollEffects();
  }

  function closeMenu() {
    navigation.classList.remove("open");
    menuButton.setAttribute("aria-expanded", "false");
  }

  menuButton.addEventListener("click", () => {
    const open = menuButton.getAttribute("aria-expanded") !== "true";
    menuButton.setAttribute("aria-expanded", String(open));
    navigation.classList.toggle("open", open);
  });
  navigation.addEventListener("click", (event) => {
    if (event.target.closest("a")) closeMenu();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation.classList.contains("open")) {
      closeMenu();
      menuButton.focus();
    }
  });
  mobileNavigation.addEventListener("change", closeMenu);
  document.documentElement.classList.add("enhanced");

  // Size the anchor offset from the actual header, including a wrapped mobile menu.
  new ResizeObserver((entries) => {
    document.documentElement.style.setProperty(
      "--header-height",
      entries[0].target.getBoundingClientRect().height + "px",
    );
  }).observe(document.querySelector(".masthead"));

  const sections = [...document.querySelectorAll("main > section[id]")];
  const projects = [...document.querySelectorAll(".project-detail")];
  const portrait = document.querySelector(".portrait");
  let frame = null;

  function updateScrollEffects() {
    frame = null;
    const active =
      [...sections]
        .reverse()
        .find(
          (section) => section.getBoundingClientRect().top <= innerHeight * 0.4,
        ) || sections[0];
    navigation.querySelectorAll("a").forEach((link) => {
      if (link.hash === "#" + active.id)
        link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    projects.forEach((project) => {
      const rect = project.getBoundingClientRect();
      const depth = paused
        ? 0
        : Math.max(
            -1,
            Math.min(
              1,
              (rect.top + rect.height / 2 - innerHeight / 2) / innerHeight,
            ),
          );
      project.style.setProperty("--art-x", depth * -8 + "deg");
      project.style.setProperty("--art-y", depth * 5 + "deg");
    });
    const portraitRect = portrait.getBoundingClientRect();
    const shift = paused
      ? 0
      : Math.max(
          -12,
          Math.min(12, (portraitRect.top - innerHeight / 2) * 0.025),
        );
    portrait.style.setProperty("--photo-y", shift + "px");
  }
  function requestScrollEffects() {
    if (frame === null) frame = requestAnimationFrame(updateScrollEffects);
  }

  if ("IntersectionObserver" in window) {
    const revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.remove("is-pending");
          revealObserver.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px 50px 0px", threshold: 0.02 },
    );
    document.querySelectorAll(".reveal").forEach((element) => {
      // Direct links and initial viewport content are visible immediately.
      if (element.getBoundingClientRect().top > innerHeight)
        element.classList.add("is-pending");
      revealObserver.observe(element);
    });
    document.documentElement.classList.add("motion-ready");
  }

  // Keep previously shared project fragments useful after curating the portfolio.
  function resolveFragment() {
    const id = location.hash.slice(1);
    if (id.startsWith("project-") && !document.getElementById(id)) {
      history.replaceState(null, "", "#projects");
      document.getElementById("projects").scrollIntoView();
    }
    const target = document.getElementById(location.hash.slice(1));
    target?.classList.remove("is-pending");
    requestScrollEffects();
  }

  window.addEventListener("scroll", requestScrollEffects, { passive: true });
  window.addEventListener("resize", requestScrollEffects);
  window.addEventListener("hashchange", resolveFragment);
  window.addEventListener("popstate", resolveFragment);
  motionButton.addEventListener("click", () => {
    paused = !paused;
    setMotion();
  });
  reducedMotion.addEventListener("change", () => {
    paused = reducedMotion.matches;
    setMotion();
  });
  motionButton.hidden = false;
  setMotion();
  resolveFragment();
})();
