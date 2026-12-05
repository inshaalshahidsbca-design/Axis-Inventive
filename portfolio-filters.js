// Portfolio filter rail: one row of round filters that drifts slowly on its own,
// with arrow buttons above. Pauses while hovered, focused or touched.
const filterRail = document.getElementById('portfolio-filter-rail');
if (filterRail) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const speed = 0.35; // pixels per frame
  let position = filterRail.scrollLeft;
  let pausedUntil = 0;
  let holding = false;
  let visible = true;
  let frame = 0;

  const maxScroll = () => filterRail.scrollWidth - filterRail.clientWidth;
  const pause = ms => { pausedUntil = performance.now() + ms; };
  const updateArrows = () => {
    const max = maxScroll();
    document.querySelectorAll('[data-filter-scroll]').forEach(button => {
      button.disabled = max <= 2;
    });
  };

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if (!visible || holding || reduced.matches || now < pausedUntil) { position = filterRail.scrollLeft; return; }
    const max = maxScroll();
    if (max <= 2) return;
    // At the end, rest briefly, glide back to the start, then carry on.
    if (position >= max - 1) {
      pause(2600);
      filterRail.scrollTo({ left: 0, behavior: 'smooth' });
      position = 0;
      return;
    }
    position = Math.min(max, position + speed);
    filterRail.scrollLeft = position;
  }

  document.querySelectorAll('[data-filter-scroll]').forEach(button => button.addEventListener('click', () => {
    const direction = Number(button.dataset.filterScroll);
    const max = maxScroll();
    let target = filterRail.scrollLeft + direction * filterRail.clientWidth * 0.6;
    // Wrap around at either end so the arrows always move somewhere.
    if (direction > 0 && filterRail.scrollLeft >= max - 2) target = 0;
    if (direction < 0 && filterRail.scrollLeft <= 2) target = max;
    filterRail.scrollTo({ left: target, behavior: reduced.matches ? 'auto' : 'smooth' });
    position = Math.max(0, Math.min(max, target));
    pause(5000);
  }));

  // Hold still while someone is reading or choosing.
  const rail = filterRail.closest('.portfolio-filters') || filterRail;
  rail.addEventListener('mouseenter', () => { holding = true; });
  rail.addEventListener('mouseleave', () => { holding = false; position = filterRail.scrollLeft; });
  rail.addEventListener('focusin', () => { holding = true; });
  rail.addEventListener('focusout', () => { holding = false; position = filterRail.scrollLeft; });
  filterRail.addEventListener('pointerdown', () => pause(5000));
  filterRail.addEventListener('wheel', () => pause(5000), { passive: true });
  filterRail.addEventListener('touchstart', () => pause(6000), { passive: true });

  // Keep the chosen filter in view.
  filterRail.addEventListener('click', event => {
    const chosen = event.target.closest('[data-gallery-filter]');
    if (!chosen) return;
    pause(6000);
    chosen.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  });

  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(filterRail);
  if ('ResizeObserver' in window) new ResizeObserver(updateArrows).observe(filterRail);
  updateArrows();
  frame = requestAnimationFrame(tick);
}
