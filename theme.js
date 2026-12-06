// Auto-scale: the whole site (text, buttons, spacing, images) resizes itself smoothly to fit any screen.
// Each screen type has a "design width" the layout was made for; other widths scale up or down from it.
(() => {
  const root = document.documentElement;
  const clamp = (min, value, max) => Math.min(max, Math.max(min, value));
  function scaleFor(width) {
    if (width <= 640) return clamp(0.85, width / 390, 1.12);   // phones, designed at 390px
    if (width < 1024) return clamp(0.92, width / 834, 1.1);    // tablets, designed at 834px
    return clamp(0.86, width / 1440, 1.35);                    // laptops and big screens, designed at 1440px
  }
  let frame = 0;
  function apply() {
    frame = 0;
    const zoom = scaleFor(window.innerWidth).toFixed(3);
    if (root.style.zoom !== zoom) root.style.zoom = zoom;
    root.style.setProperty('--auto-scale', zoom);
  }
  apply();
  window.addEventListener('resize', () => { if (!frame) frame = requestAnimationFrame(apply); });
})();

// Light/dark theme: dark by default, remembered in localStorage ("axis-theme").
(() => {
  const root = document.documentElement;
  let mode = 'dark';
  try { if (localStorage.getItem('axis-theme') === 'light') mode = 'light'; } catch (_) {}
  function apply(value) {
    root.dataset.theme = value;
    root.style.colorScheme = value;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', value === 'dark' ? '#000000' : '#ffffff');
    const buttons = [document.getElementById('theme-toggle')].filter(Boolean);
    buttons.forEach(button => {
      button.setAttribute('aria-label', value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      button.title = value === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-pressed', String(value === 'light'));
    });
  }
  apply(mode);
  document.addEventListener('DOMContentLoaded', () => {
    apply(mode);
    const toggle = () => {
      mode = root.dataset.theme === 'dark' ? 'light' : 'dark';
      apply(mode);
      try { localStorage.setItem('axis-theme', mode); } catch (_) {}
    };
    document.getElementById('theme-toggle')?.addEventListener('click', toggle);
  });
  window.addEventListener('storage', event => {
    if (event.key === 'axis-theme') { mode = event.newValue === 'light' ? 'light' : 'dark'; apply(mode); }
  });
})();
