"use strict";

const catalog = document.querySelector("[data-catalog]");
const viewer = document.querySelector("#aluninha-preview-dialog");
let previewOpener;

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

for (const reel of document.querySelectorAll("[data-carousel]")) {
  const track = reel.querySelector("[data-track]");
  const cards = [...track.children];
  const controls = reel.querySelector("[data-carousel-controls]");
  const playback = controls.querySelector("[data-playback]");
  const speed = 42; // Pixels per second.
  let cycleWidth = 0;
  let trackWidth = 0;
  let visible = false;
  let paused = reducedMotion.matches;
  let interacting = false;
  let resumeTimer;
  let frame = 0;
  let previousTime = 0;
  let previousScroll = 0;
  let position = 0;

  function scrollInLoop(left) {
    const relative = ((left % cycleWidth) + cycleWidth) % cycleWidth;
    track.scrollLeft = cycleWidth + relative;
  }

  function animate(now) {
    const scroll = track.scrollLeft;
    if (scroll !== previousScroll) position = scroll;
    if (previousTime) {
      position += speed * Math.min(now - previousTime, 50) / 1000;
      if (position >= 2 * cycleWidth) position -= cycleWidth;
      track.scrollLeft = position;
    }
    previousScroll = track.scrollLeft;
    previousTime = now;
    frame = requestAnimationFrame(animate);
  }

  function schedule() {
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = 0;
    if (!cycleWidth || paused || !visible || interacting || document.hidden ||
        track.contains(document.activeElement) || viewer?.open) return;
    position = track.scrollLeft;
    previousScroll = position;
    frame = requestAnimationFrame(animate);
  }

  function cloneCard(card) {
    const clone = card.cloneNode(true);
    clone.dataset.reelCopy = "";
    clone.setAttribute("aria-hidden", "true");
    clone.style.backgroundColor = getComputedStyle(card).backgroundColor;
    clone.querySelector("a").tabIndex = -1;
    return clone;
  }

  function rebuildLoop(reset = false) {
    const offset = cycleWidth && !reset ? track.scrollLeft % cycleWidth : 0;
    track.querySelectorAll("[data-reel-copy]").forEach(copy => copy.remove());
    trackWidth = track.clientWidth;
    cycleWidth = 0;
    track.classList.remove("is-looping");
    const shown = cards.filter(card => !card.hidden);
    const canLoop = shown.length > 1 && track.scrollWidth > trackWidth + 2;
    controls.hidden = !canLoop;
    if (canLoop) {
      const leading = shown.map(cloneCard);
      const trailing = shown.map(cloneCard);
      track.classList.add("is-looping");
      track.prepend(...leading);
      track.append(...trailing);
      cycleWidth = trailing[0].getBoundingClientRect().left - shown[0].getBoundingClientRect().left;
      scrollInLoop(offset);
    }
    schedule();
  }

  function move(direction) {
    const card = cards.find(card => !card.hidden);
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    scrollInLoop(track.scrollLeft + direction * (card.getBoundingClientRect().width + gap));
    schedule();
  }

  function showPlayback() {
    playback.textContent = paused ? "▶" : "Ⅱ";
    playback.setAttribute("aria-label", paused ? "Reproduzir carrossel" : "Pausar carrossel");
    schedule();
  }

  function finishInteraction() {
    if (!interacting) return;
    clearTimeout(resumeTimer);
    resumeTimer = setTimeout(() => {
      interacting = false;
      schedule();
    }, 900);
  }

  controls.querySelector("[data-prev]").addEventListener("click", () => move(-1));
  controls.querySelector("[data-next]").addEventListener("click", () => move(1));
  playback.addEventListener("click", () => {
    paused = !paused;
    showPlayback();
  });
  track.addEventListener("scroll", () => {
    if (!cycleWidth || frame || track.contains(document.activeElement)) return;
    const left = track.scrollLeft;
    if (left <= 1 || left >= track.scrollWidth - track.clientWidth - 1) scrollInLoop(left);
  }, {passive: true});
  track.addEventListener("catalog:filter", () => rebuildLoop(true));
  new ResizeObserver(() => {
    if (track.clientWidth !== trackWidth) rebuildLoop();
  }).observe(track);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }, {threshold: 0.25}).observe(track);
  track.addEventListener("focusin", schedule);
  track.addEventListener("focusout", () => requestAnimationFrame(schedule));
  track.addEventListener("pointerdown", () => {
    clearTimeout(resumeTimer);
    interacting = true;
    schedule();
  }, {passive: true});
  for (const event of ["pointerup", "pointercancel"]) {
    window.addEventListener(event, finishInteraction, {passive: true});
  }
  track.addEventListener("wheel", event => {
    if (!event.deltaX && !event.shiftKey) return;
    interacting = true;
    schedule();
    finishInteraction();
  }, {passive: true});
  document.addEventListener("visibilitychange", schedule);
  viewer?.addEventListener("close", schedule);
  reducedMotion.addEventListener("change", event => {
    paused = event.matches;
    showPlayback();
  });
  rebuildLoop();
  showPlayback();
}

if (catalog) {
  const filters = [...catalog.querySelectorAll("[data-filter]")];
  const track = catalog.querySelector("[data-track]");
  const cards = [...track.querySelectorAll("[data-group]:not([data-reel-copy])")];
  const status = catalog.querySelector("[role=status]");
  catalog.querySelector("[data-filters]").hidden = false;

  for (const filter of filters) {
    filter.addEventListener("click", () => {
      for (const other of filters) other.setAttribute("aria-pressed", String(other === filter));
      for (const card of cards) {
        card.hidden = filter.dataset.filter !== "todas" && !card.dataset.group.split(" ").includes(filter.dataset.filter);
      }
      const count = cards.filter(card => !card.hidden).length;
      status.textContent = count === 1 ? "1 prévia" : `${count} prévias`;
      track.dispatchEvent(new Event("catalog:filter"));
    });
  }
}

if (viewer && typeof viewer.showModal === "function") {
  const image = viewer.querySelector("img");
  const title = viewer.querySelector("h3");
  const close = viewer.querySelector("button");
  document.addEventListener("click", event => {
    const link = event.target.closest("[data-preview]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    previewOpener = link.closest("[data-reel-copy]") ? link.closest("[data-track]") : link;
    title.textContent = link.dataset.preview;
    image.alt = link.dataset.preview;
    image.src = link.href;
    viewer.showModal();
    close.focus();
  });
  close.addEventListener("click", () => viewer.close());
  viewer.addEventListener("click", event => {
    if (event.target !== viewer) return;
    const bounds = viewer.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right ||
        event.clientY < bounds.top || event.clientY > bounds.bottom) viewer.close();
  });
  viewer.addEventListener("close", () => {
    image.removeAttribute("src");
    previewOpener?.focus({preventScroll: true});
  });
}
