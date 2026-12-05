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
