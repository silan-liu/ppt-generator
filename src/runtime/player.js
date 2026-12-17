(function () {
  const deck = document.getElementById("deck");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const counter = document.getElementById("deck-counter");
  const progressBar = document.getElementById("deck-progress-bar");
  const total = slides.length;
  if (!deck || total === 0) return;

  function updateScale() {
    const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
    deck.style.setProperty("--scale", String(scale));
  }

  function readHashIndex() {
    const raw = window.location.hash.replace(/^#/, "");
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return 0;
    return Math.min(Math.max(parsed - 1, 0), total - 1);
  }

  let current = readHashIndex();

  function go(nextIndex) {
    current = Math.min(Math.max(nextIndex, 0), total - 1);
    slides.forEach((slide, idx) => {
      slide.classList.toggle("is-active", idx === current);
    });

    if (counter) {
      counter.textContent = `${current + 1} / ${total}`;
    }
    if (progressBar) {
      const pct = total === 1 ? 100 : ((current + 1) / total) * 100;
      progressBar.style.width = `${pct}%`;
    }

    const targetHash = `#${current + 1}`;
    if (window.location.hash !== targetHash) {
      window.history.replaceState(null, "", targetHash);
    }
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  window.addEventListener("resize", updateScale);
  window.addEventListener("hashchange", () => go(readHashIndex()));

  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case " ":
      case "Enter":
        event.preventDefault();
        go(current + 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
      case "Backspace":
        event.preventDefault();
        go(current - 1);
        break;
      case "Home":
        event.preventDefault();
        go(0);
        break;
      case "End":
        event.preventDefault();
        go(total - 1);
        break;
      case "f":
      case "F":
        event.preventDefault();
        toggleFullscreen();
        break;
    }
  });

  let touchStartX = null;
  window.addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.changedTouches[0]?.clientX ?? null;
    },
    { passive: true },
  );
  window.addEventListener(
    "touchend",
    (event) => {
      if (touchStartX === null) return;
      const dx = (event.changedTouches[0]?.clientX ?? touchStartX) - touchStartX;
      touchStartX = null;
      if (Math.abs(dx) < 40) return;
      go(dx < 0 ? current + 1 : current - 1);
    },
    { passive: true },
  );

  updateScale();
  go(current);
  window.requestAnimationFrame(() => deck.classList.add("is-ready"));
})();
