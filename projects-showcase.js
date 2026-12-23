(() => {
  const list = document.querySelector(".project-showcase-list");
  if (!list) return;

  const items = [...list.querySelectorAll(".project-showcase-item")];
  const filters = [...document.querySelectorAll("[data-showcase-filter]")];
  const dockTargets = [...list.querySelectorAll("[data-showcase-dock]")];
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  document.body.classList.add("js-showcase");

  let revealObserver = null;
  if ("IntersectionObserver" in window && !reduceMotion.matches) {
    revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, {
      threshold: 0.12,
      rootMargin: "0px 0px -8% 0px"
    });
  }

  function revealItem(item) {
    if (reduceMotion.matches || !revealObserver) {
      item.classList.add("is-visible");
      return;
    }
    const rect = item.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96) {
      window.requestAnimationFrame(() => item.classList.add("is-visible"));
      return;
    }
    revealObserver.observe(item);
  }

  function setFilter(filter) {
    let visibleIndex = 0;
    filters.forEach((button) => {
      const active = button.dataset.showcaseFilter === filter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });

    items.forEach((item) => {
      const categories = (item.dataset.category || "").split(/\s+/).filter(Boolean);
      const matches = filter === "all" || categories.includes(filter);
      if (!matches) {
        item.classList.add("is-filtered-out");
        item.classList.remove("is-visible");
        revealObserver?.unobserve(item);
        return;
      }

      item.classList.remove("is-filtered-out");
      item.classList.toggle("is-reversed", visibleIndex % 2 === 1);
      item.style.setProperty("--showcase-delay", `${Math.min(visibleIndex, 4) * 90}ms`);
      visibleIndex += 1;
      revealItem(item);
    });

  }

  setFilter("all");

  filters.forEach((button) => {
    button.addEventListener("click", () => setFilter(button.dataset.showcaseFilter || "all"));
  });

  reduceMotion.addEventListener?.("change", () => {
    if (!reduceMotion.matches) return;
    items.forEach((item) => {
      if (!item.classList.contains("is-filtered-out")) item.classList.add("is-visible");
    });
  });

  function attachDockEffect(element) {
    const isImage = element.dataset.showcaseDock === "image";
    const maxShift = isImage ? 8 : 7;
    const maxScale = isImage ? 0.025 : 0.035;

    function resetDock() {
      element.style.setProperty("--dock-x", "0px");
      element.style.setProperty("--dock-y", "0px");
      element.style.setProperty("--dock-scale", "1");
    }

    element.addEventListener("pointermove", (event) => {
      if (!finePointer.matches || reduceMotion.matches) return;
      const rect = element.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
      const distance = Math.min(1, Math.hypot(x, y));
      element.style.setProperty("--dock-x", `${(x * maxShift).toFixed(2)}px`);
      element.style.setProperty("--dock-y", `${(y * maxShift).toFixed(2)}px`);
      element.style.setProperty("--dock-scale", (1 + maxScale * (1 - distance * 0.45)).toFixed(4));
    }, { passive: true });

    element.addEventListener("pointerleave", resetDock);
    element.addEventListener("pointercancel", resetDock);
    element.addEventListener("blur", resetDock);
  }

  dockTargets.forEach(attachDockEffect);
})();
