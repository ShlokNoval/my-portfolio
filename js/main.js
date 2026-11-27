(() => {
  const links = [...document.querySelectorAll("[data-project]")];
  const articles = links.map((link) =>
    document.getElementById(link.dataset.project),
  );
  const toggle = document.getElementById("sections-toggle");
  const navigation = document.getElementById("section-nav");
  function selectProject(id) {
    requestAnimationFrame(drawTrackingArrow);
    articles.forEach((article) => {
      article.hidden = article.id !== id;
    });
    links.forEach((link) => {
      const selected = link.dataset.project === id;
      link.setAttribute("aria-expanded", String(selected));
      if (selected) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }
  function followHash() {
    const id = location.hash.slice(1);
    if (articles.some((article) => article.id === id)) {
      selectProject(id);
      requestAnimationFrame(() =>
        document.getElementById(id).scrollIntoView({ block: "start" }),
      );
    }
  }
  links.forEach((link) => {
    link.setAttribute("aria-controls", link.dataset.project);
    link.addEventListener("click", (event) => {
      event.preventDefault();
      selectProject(link.dataset.project);
      if (location.hash !== link.hash) history.pushState(null, "", link.hash);
      if (matchMedia("(max-width: 999px)").matches)
        link.scrollIntoView({ block: "start" });
      else
        document
          .getElementById(link.dataset.project)
          .scrollIntoView({ block: "start" });
    });
  });
  selectProject(
    articles.some((article) => "#" + article.id === location.hash)
      ? location.hash.slice(1)
      : articles[0].id,
  );
  document.documentElement.classList.add("enhanced");
  window.addEventListener("hashchange", followHash);
  window.addEventListener("popstate", () => {
    if (!location.hash || location.hash === "#projects")
      selectProject(articles[0].id);
    followHash();
  });
  followHash();
  toggle.addEventListener("click", () => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", String(open));
    navigation.classList.toggle("open", open);
  });
  navigation.addEventListener("click", (event) => {
    if (!event.target.closest("a")) return;
    navigation.classList.remove("open");
    toggle.setAttribute("aria-expanded", "false");
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && navigation.classList.contains("open")) {
      navigation.classList.remove("open");
      toggle.setAttribute("aria-expanded", "false");
      toggle.focus();
    }
  });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          navigation.querySelectorAll("a").forEach((link) => {
            if (link.hash === "#" + entry.target.id)
              link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
          });
        });
      },
      { rootMargin: "-15% 0px -60% 0px" },
    );
    document
      .querySelectorAll("main > section[id]")
      .forEach((section) => observer.observe(section));
  }

  function drawTrackingArrow() {
    const stage = document.querySelector(".tracking-stage");
    if (!stage.getClientRects().length) return;
    const origin = stage.getBoundingClientRect();
    const first = document.querySelector(".frame-a i").getBoundingClientRect();
    const second = document.querySelector(".frame-b i").getBoundingClientRect();
    const x = first.left + first.width / 2;
    const y = first.top + first.height / 2;
    const dx = second.left + second.width / 2 - x;
    const dy = second.top + second.height / 2 - y;
    const arrow = document.querySelector(".displacement");
    arrow.style.left = x - origin.left + "px";
    arrow.style.top = y - origin.top + "px";
    arrow.style.width = Math.hypot(dx, dy) + "px";
    arrow.style.transform = "rotate(" + Math.atan2(dy, dx) + "rad)";
  }
  const separation = document.getElementById("frame-separation");
  separation.addEventListener("input", () => {
    const distance = Number(separation.value);
    document
      .querySelector(".frame-b")
      .style.setProperty("--separation", distance + "px");
    document.querySelector(".frame-b").style.transform =
      "translate(" +
      distance +
      "px," +
      distance * 0.6 +
      "px) rotateX(25deg) rotateY(-20deg)";
    drawTrackingArrow();
  });
  window.addEventListener("resize", drawTrackingArrow);
  matchMedia("(prefers-reduced-motion: reduce)").addEventListener(
    "change",
    drawTrackingArrow,
  );
})();
