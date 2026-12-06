// Portfolio filter rail: one row of round filters, moved only by the visitor
// (arrow buttons, swipe or scroll). It does not scroll by itself.
const filterRail = document.getElementById('portfolio-filter-rail');
if (filterRail) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  const maxScroll = () => filterRail.scrollWidth - filterRail.clientWidth;
  const updateArrows = () => {
    const max = maxScroll();
    document.querySelectorAll('[data-filter-scroll]').forEach(button => {
      button.disabled = max <= 2;
    });
  };

  document.querySelectorAll('[data-filter-scroll]').forEach(button => button.addEventListener('click', () => {
    const direction = Number(button.dataset.filterScroll);
    const max = maxScroll();
    let target = filterRail.scrollLeft + direction * filterRail.clientWidth * 0.6;
    // Wrap around at either end so the arrows always move somewhere.
    if (direction > 0 && filterRail.scrollLeft >= max - 2) target = 0;
    if (direction < 0 && filterRail.scrollLeft <= 2) target = max;
    filterRail.scrollTo({ left: target, behavior: reduced.matches ? 'auto' : 'smooth' });
  }));

  // Keep the chosen filter in view.
  filterRail.addEventListener('click', event => {
    const chosen = event.target.closest('[data-gallery-filter]');
    if (!chosen) return;
    chosen.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  });

  if ('ResizeObserver' in window) new ResizeObserver(updateArrows).observe(filterRail);
  updateArrows();
}
