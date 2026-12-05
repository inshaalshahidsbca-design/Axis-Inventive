// Page state and navigation.
const currentPage = location.pathname.split('/').pop() || 'index.html';
document.querySelectorAll('.site-nav > a').forEach(link => {
  if (new URL(link.href).pathname.split('/').pop() === currentPage) link.setAttribute('aria-current', 'page');
});
const menuButton = document.getElementById('menu-toggle');
const menuPanel = document.getElementById('site-nav');
document.addEventListener('click', event => {
  if (menuButton?.getAttribute('aria-expanded') === 'true' && !menuPanel.contains(event.target) && !menuButton.contains(event.target)) closeMenu();
});
window.matchMedia('(min-width: 901px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

// Native scrolling keeps both carousels usable on touch screens and without animation.
document.querySelectorAll('[data-carousel]').forEach(carousel => {
  const track = carousel.querySelector('[data-carousel-track]');
  if (!track) return;
  let items = [...track.children];
  const status = carousel.querySelector('[data-carousel-status]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const update = () => {
    const first = Math.max(0, items.findIndex(item => item.offsetLeft + item.offsetWidth > track.offsetLeft + track.scrollLeft + 10));
    if (status) status.textContent = `${String(first + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`;
  };
  function move(direction) {
    const step = Math.max(1, Math.floor(track.clientWidth / Math.max(1, items[0]?.offsetWidth || track.clientWidth)));
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const distance = step * ((items[0]?.offsetWidth || track.clientWidth) + gap);
    const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 8;
    const atStart = track.scrollLeft <= 8;
    track.scrollTo({ left: direction > 0 && atEnd ? 0 : direction < 0 && atStart ? track.scrollWidth : track.scrollLeft + distance * direction, behavior: reduced.matches ? 'auto' : 'smooth' });
  }
  carousel.querySelector('[data-carousel-prev]')?.addEventListener('click', () => move(-1));
  carousel.querySelector('[data-carousel-next]')?.addEventListener('click', () => move(1));
  track.addEventListener('keydown', event => { if (event.target === track && ['ArrowLeft','ArrowRight'].includes(event.key)) { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1); } });
  let timer;
  // Testimonial cards load after this runs, so refresh the item list when they arrive.
  track.addEventListener('carousel:update', () => { items = [...track.children]; update(); });
  track.addEventListener('scroll', () => { clearTimeout(timer); timer = setTimeout(update, 120); }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(update).observe(track);
  update();
});

// Use a configured scheduling/meeting link, or email a call request for confirmation.
const bookingDialog = document.getElementById('booking-dialog');
const bookingForm = document.getElementById('booking-form');
let bookingTrigger;
if (bookingDialog && bookingForm) {
  const bookingConfig = window.AXIS_BOOKING;
  let bookingUrl;
  try {
    const parsed = new URL(bookingConfig?.url || '');
    if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) bookingUrl = parsed.href;
  } catch (_) { /* No valid external link: keep the call-request form. */ }
  if (bookingUrl) {
    const directMeeting = bookingConfig.type === 'meeting';
    bookingForm.hidden = true;
    bookingDialog.querySelector('.booking-intro').textContent = directMeeting
      ? 'Already arranged a time with us? Open the meeting link to join your call.'
      : 'Choose an available time on our booking page. Your confirmation will include the call details.';
    const link = document.createElement('a');
    link.className = 'button button-primary';
    link.href = bookingUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = directMeeting ? 'Open meeting link ↗' : 'Choose a time ↗';
    link.dataset.bookingLink = '';
    bookingForm.before(link);
  }
  const date = bookingForm.elements.namedItem('date');
  const toDate = value => `${value.getFullYear()}-${String(value.getMonth()+1).padStart(2,'0')}-${String(value.getDate()).padStart(2,'0')}`;
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate()+1);
  const latest = new Date(); latest.setDate(latest.getDate()+89);
  date.min = toDate(tomorrow); date.max = toDate(latest);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const zoneSelect = bookingForm.elements.namedItem('timezone');
  if (zone && ![...zoneSelect.options].some(option => option.value === zone)) zoneSelect.add(new Option(zone.replaceAll('_',' '), zone));
  if (zone) zoneSelect.value = zone;
  document.querySelectorAll('[data-book-call]').forEach(button => button.addEventListener('click', () => { bookingTrigger = button; bookingDialog.showModal(); (bookingDialog.querySelector('[data-booking-link]') || bookingForm.elements.namedItem('name')).focus(); }));
  document.getElementById('booking-close').addEventListener('click', () => bookingDialog.close());
  bookingDialog.addEventListener('close', () => bookingTrigger?.focus());
  bookingForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!bookingForm.reportValidity()) return;
    const data = new FormData(bookingForm);
    const status = document.getElementById('booking-status');
    const button = bookingForm.querySelector('[type="submit"]');
    if (button.disabled) return;
    button.disabled = true; status.textContent = 'Sending your request…';
    try {
      await window.submitAxisLead(data, 'booking');
      status.textContent = 'Call request sent. We will confirm the time and meeting link by email. Your call is not booked until confirmed.';
      bookingForm.reset(); if (zone) zoneSelect.value = zone;
    } catch (error) { status.textContent = error instanceof TypeError ? 'Booking requests are unavailable. Please contact us by email or WhatsApp.' : error.message; }
    finally { button.disabled = false; }
  });
}

// ---- Cursor trail ----
// A glowing blue comet tail that follows the mouse; the normal cursor stays visible.
// One canvas, drawn only while the trail is fading. Desktop mice only; off for touch,
// reduced motion and while a dialog is open. The tip glows larger over links and buttons.
const pointerAllowed = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 901px) and (prefers-reduced-motion: no-preference)');
let pointerCleanup;
function setupPointer() {
  pointerCleanup?.(); pointerCleanup = undefined;
  if (!pointerAllowed.matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'pointer-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  const ctx = canvas.getContext('2d');
  const points = []; // newest last: { x, y, life }
  let frame = 0, dpr = 1, hover = false, glow = 0;
  const resize = () => { dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; };
  resize();

  function render() {
    const rgb = document.documentElement.dataset.theme === 'light' ? '23,92,211' : '87,155,255';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    points.forEach(point => { point.life -= .05; });
    while (points.length && points[0].life <= 0) points.shift();
    glow += ((hover ? 1 : 0) - glow) * .18;
    const count = points.length;
    // Tail: tapered, fading segments, thickest and brightest at the tip.
    ctx.lineCap = 'round';
    ctx.shadowColor = `rgb(${rgb})`;
    ctx.shadowBlur = 12;
    for (let i = 1; i < count; i++) {
      const from = points[i - 1], to = points[i], strength = (i / count) * to.life;
      ctx.strokeStyle = `rgba(${rgb},${strength * .8})`;
      ctx.lineWidth = .8 + strength * 5;
      ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // Tip: a soft glow, larger over clickable things.
    const tip = points[count - 1];
    if (tip) {
      const radius = 10 + glow * 14;
      const light = ctx.createRadialGradient(tip.x, tip.y, 0, tip.x, tip.y, radius);
      light.addColorStop(0, `rgba(${rgb},${(.45 + glow * .2) * tip.life})`);
      light.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = light;
      ctx.beginPath(); ctx.arc(tip.x, tip.y, radius, 0, Math.PI * 2); ctx.fill();
    }
    frame = count ? requestAnimationFrame(render) : 0;
  }
  const clear = () => { points.length = 0; };
  function move(event) {
    if (event.pointerType !== 'mouse' || document.querySelector('dialog[open]')) { clear(); return; }
    points.push({ x: event.clientX, y: event.clientY, life: 1 });
    if (points.length > 26) points.shift();
    hover = Boolean(event.target.closest?.('a,button,summary,input,select,textarea,[data-gallery-card],.service-card,.showcase-card'));
    if (!frame) frame = requestAnimationFrame(render);
  }
  document.addEventListener('pointermove', move, { passive: true });
  document.addEventListener('pointerleave', clear);
  window.addEventListener('blur', clear);
  window.addEventListener('resize', resize);
  pointerCleanup = () => {
    cancelAnimationFrame(frame);
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerleave', clear);
    window.removeEventListener('blur', clear);
    window.removeEventListener('resize', resize);
    canvas.remove();
  };
}
pointerAllowed.addEventListener('change',setupPointer);setupPointer();

