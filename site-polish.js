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
    const first = Math.max(0, items.findIndex(item => item.offsetLeft + item.offsetWidth / 2 > track.offsetLeft + track.scrollLeft));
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

// ---- Mouse halo: a precise dot, softly following ring and a click ripple. ----
// Native cursor stays visible; no smoke, touch effects or background animation loop.
const pointerAllowed = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
let pointerCleanup;
function setupPointer() {
  pointerCleanup?.(); pointerCleanup = undefined;
  if (!pointerAllowed.matches) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'pointer-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;';
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  document.body.append(canvas);
  let frame = 0, dpr = 1, x = 0, y = 0, ringX = 0, ringY = 0;
  let radius = 15, hover = false, active = false, lastMove = 0, previous = 0, ripple = null;
  const clear = () => {
    cancelAnimationFrame(frame); frame = 0; active = false; ripple = null;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };
  const resize = () => {
    clear();
    dpr = Math.min(devicePixelRatio || 1, 2);
    const zoom = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    canvas.style.width = `${innerWidth / zoom}px`;
    canvas.style.height = `${innerHeight / zoom}px`;
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  };
  function render(now) {
    frame = 0;
    if (document.hidden || document.querySelector('dialog[open]')) { clear(); return; }
    const dt = Math.min(50, now - previous || 16); previous = now;
    const ease = 1 - Math.exp(-dt / 65);
    ringX += (x - ringX) * ease; ringY += (y - ringY) * ease;
    radius += ((hover ? 24 : 15) - radius) * ease;
    const opacity = Math.max(0, 1 - Math.max(0, now - lastMove - 700) / 350);
    const isLight = document.documentElement.dataset.theme === 'light';
    const color = hover ? (isLight ? '23,92,211' : '47,123,255') : isLight ? '20,20,20' : '245,245,245';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = `rgba(${color},${opacity * .65})`;
    ctx.beginPath(); ctx.arc(ringX, ringY, radius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = `rgba(${color},${opacity * .85})`;
    ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill();
    if (ripple) {
      const age = (now - ripple.time) / 420;
      if (age >= 1) ripple = null;
      else {
        ctx.strokeStyle = `rgba(${color},${(1 - age) * .55})`;
        ctx.beginPath(); ctx.arc(ripple.x, ripple.y, 10 + age * 28, 0, Math.PI * 2); ctx.stroke();
      }
    }
    if (opacity > 0 || ripple) frame = requestAnimationFrame(render);
    else active = false;
  }
  function move(event) {
    if (event.pointerType !== 'mouse' || document.querySelector('dialog[open]') || event.target.closest?.('input,textarea,select,[contenteditable="true"]')) { clear(); return; }
    x = event.clientX; y = event.clientY;
    if (!active) { ringX = x; ringY = y; previous = performance.now(); }
    active = true; lastMove = performance.now();
    hover = Boolean(event.target.closest?.('a,button,summary,[role="button"],[role="link"]'));
    if (!frame) frame = requestAnimationFrame(render);
  }
  function press(event) {
    move(event);
    if (active && event.button === 0) {
      radius = 10; ripple = { x, y, time: performance.now() };
    }
  }
  resize();
  document.addEventListener('pointermove', move, { passive:true });
  document.addEventListener('pointerdown', press, { passive:true });
  document.addEventListener('pointerleave', clear);
  document.addEventListener('visibilitychange', clear);
  window.addEventListener('blur', clear);
  window.addEventListener('resize', resize);
  pointerCleanup = () => {
    clear(); canvas.remove();
    document.removeEventListener('pointermove', move);
    document.removeEventListener('pointerdown', press);
    document.removeEventListener('pointerleave', clear);
    document.removeEventListener('visibilitychange', clear);
    window.removeEventListener('blur', clear);
    window.removeEventListener('resize', resize);
  };
}
pointerAllowed.addEventListener('change', setupPointer);
setupPointer();
