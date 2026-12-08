// Main site script (all pages): welcome intro, menus, contact form, hero video,
// "Our services" dropdown, the Nelon AI chat, How It Works cards and service galleries.

// ---- Welcome intro ----
const intro = document.getElementById('intro');
let introTimer;
function closeIntro() {
  if (!intro || intro.classList.contains('is-gone')) return;
  clearTimeout(introTimer);
  intro.classList.add('is-gone');
  intro.setAttribute('aria-hidden', 'true');
  try { sessionStorage.setItem('axis-intro-seen', 'yes'); } catch (_) {}
  window.setTimeout(() => { intro.remove(); }, 650);
}

const isReload = (() => {
  try {
    const navEntries = performance.getEntriesByType('navigation');
    if (navEntries.length && navEntries[0].type === 'reload') return true;
    return Boolean(performance.navigation && performance.navigation.type === 1);
  } catch (_) { return false; }
})();

try {
  if (isReload || new URLSearchParams(window.location.search).has('intro')) {
    sessionStorage.removeItem('axis-intro-seen');
  }
} catch (_) {}

try {
  if (sessionStorage.getItem('axis-intro-seen') === 'yes' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    closeIntro();
  } else {
    introTimer = window.setTimeout(closeIntro, 3400);
  }
} catch (_) { introTimer = window.setTimeout(closeIntro, 3400); }

// ---- Mobile menu, reveal-on-scroll and contact form ----
const toggle = document.getElementById('menu-toggle');
const nav = document.getElementById('site-nav');
function closeMenu() { nav.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); }
toggle?.addEventListener('click', () => {
  const open = nav.classList.toggle('is-open');
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
});
nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeMenu(); closeIntro(); } });

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); obs.unobserve(entry.target); } });
  }, { threshold: 0.07, rootMargin: '0px 0px 30px 0px' });
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
} else document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));

document.getElementById('year').textContent = new Date().getFullYear();
// Footer clock: live time in Karachi (Asia/Karachi), updated every second.
const karachiTime = document.getElementById('karachi-time');
if (karachiTime) {
  const format = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Karachi', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const tick = () => { karachiTime.textContent = format.format(new Date()); };
  tick(); setInterval(tick, 1000);
}
// Saves a contact or call request on the studio server so it appears in the admin panel.
window.saveAxisLead = async function (data, kind = 'inquiry') {
  const value = key => String(data.get(key) || '').trim();
  const body = { name: value('name'), email: value('email'), company: value('company'), service: value('service'), budget: value('budget'), message: value('message'), date: value('date'), time: value('time'), timezone: value('timezone'), website: value('website'), consent: data.has('consent') };
  const response = await fetch(kind === 'booking' ? '/api/book-call' : '/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Your request could not be saved.');
  return result;
};
// Saved on the server and emailed (EmailJS). Success if either one worked.
window.submitAxisLead = async function (data, kind = 'inquiry') {
  const [saved, emailed] = await Promise.allSettled([window.saveAxisLead(data, kind), window.sendAxisInquiry(data, kind)]);
  if (saved.status === 'rejected' && emailed.status === 'rejected') throw emailed.reason;
};
// Newsletter sign-up in the footer of every page.
document.querySelectorAll('[data-newsletter]').forEach(form => form.addEventListener('submit', async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;
  const button = form.querySelector('button'); const note = form.querySelector('[data-newsletter-note]');
  if (button.disabled) return;
  button.disabled = true; note.textContent = 'Subscribing…';
  try {
    if (form.elements.website.value) throw new Error('Please try again.');
    const email = form.elements.email.value.trim();
    // Save on the server (admin → Newsletter) and email the studio inbox; either one is enough.
    const save = fetch('/api/subscribe', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, website: form.elements.website.value, source: location.pathname }) })
      .then(async response => { const result = await response.json().catch(() => ({})); if (!response.ok) throw Object.assign(new Error(result.error || 'Please try again.'), { fromServer: response.status < 500 }); });
    const mail = typeof window.sendAxisNewsletter === 'function' ? window.sendAxisNewsletter(email) : Promise.reject(new Error('Email unavailable'));
    const [saved, emailed] = await Promise.allSettled([save, mail]);
    if (saved.status === 'rejected' && (saved.reason.fromServer || emailed.status === 'rejected')) throw saved.reason;
    note.textContent = 'Thank you, you are subscribed.'; form.reset();
  } catch (error) { note.textContent = error instanceof TypeError ? 'Sign-up is unavailable right now. Please email info@axisinventive.com.' : error.message; }
  finally { button.disabled = false; }
}));
document.getElementById('contact-form')?.addEventListener('submit', async event => {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const button = form.querySelector('button[type="submit"]');
  if (button.disabled) return;
  const note = document.getElementById('form-note');
  const data = new FormData(form);
  button.disabled = true; note.textContent = 'Sending your inquiry…';
  try {
    await window.submitAxisLead(data);
    note.textContent = 'Your inquiry has been sent. We will get back to you soon.';
    form.reset();
  } catch (error) {
    note.textContent = error instanceof TypeError ? 'The form is unavailable. Please email info@axisinventive.com or use WhatsApp.' : error.message;
  } finally { button.disabled = false; }
});

// Keep the poster visible until a reel is needed and while autoplay is restricted.
const heroVideo = document.querySelector('[data-hero-reel]');
if (heroVideo) {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = matchMedia('(max-width: 760px)');
  const connection = navigator.connection;
  let visible = true;
  function updatePlayback() {
    if (reducedMotion.matches || connection?.saveData) {
      if (heroVideo.hasAttribute('src')) {
        heroVideo.removeAttribute('src');
        heroVideo.load();
      }
      return;
    }
    if (document.hidden || !visible) {
      heroVideo.pause();
      return;
    }
    const source = phone.matches ? 'assets/videos/showreel-mobile.mp4' : 'assets/videos/showreel.mp4';
    if (heroVideo.getAttribute('src') !== source) heroVideo.src = source;
    heroVideo.play().catch(() => {});
  }
  reducedMotion.addEventListener('change', updatePlayback);
  phone.addEventListener('change', updatePlayback);
  connection?.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      updatePlayback();
    }).observe(heroVideo);
  } else updatePlayback();
}

// ---- "Our services" dropdown ----
const expertiseMenu = document.querySelector('.expertise-menu');
// Phone/tablet full-screen menu: "Our services" opens as its own full-screen page with a Back button.
if (expertiseMenu) {
  const servicesBack = document.createElement('button');
  servicesBack.type = 'button';
  servicesBack.className = 'services-back';
  servicesBack.innerHTML = '<span aria-hidden="true">←</span> Back';
  servicesBack.setAttribute('aria-label', 'Back to menu');
  servicesBack.addEventListener('click', event => {
    event.stopPropagation();
    expertiseMenu.open = false;
    expertiseMenu.querySelector('summary').focus();
  });
  expertiseMenu.querySelector('.expertise-panel')?.prepend(servicesBack);
}
expertiseMenu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => { expertiseMenu.open = false; }));
document.addEventListener('click', event => {
  if (expertiseMenu?.open && !expertiseMenu.contains(event.target)) expertiseMenu.open = false;
});
// Desktop: open "Our services" on hover; a short delay lets the pointer cross the gap into the panel.
const hoverMenu = window.matchMedia('(hover: hover) and (min-width: 901px)');
if (expertiseMenu) {
  let closeTimer;
  expertiseMenu.addEventListener('mouseenter', () => { if (!hoverMenu.matches) return; clearTimeout(closeTimer); expertiseMenu.open = true; });
  expertiseMenu.addEventListener('mouseleave', () => { if (!hoverMenu.matches) return; closeTimer = setTimeout(() => { expertiseMenu.open = false; }, 180); });
  // A mouse click on the label keeps a hover-opened menu open; keyboard toggling (detail 0) is unchanged.
  expertiseMenu.querySelector('summary')?.addEventListener('click', event => {
    if (hoverMenu.matches && event.detail > 0 && expertiseMenu.open) event.preventDefault();
  });
}
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && expertiseMenu?.open) {
    expertiseMenu.open = false;
    expertiseMenu.querySelector('summary').focus();
  }
});

// ---- Nelon AI chat ----
// Talks to the same-origin /api/chat endpoint. Never put API keys in this file.
async function axisPost(path, payload) {
  const response = await fetch(path, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload), signal: AbortSignal.timeout(55000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'This feature is temporarily unavailable. Please contact the studio.');
  return data;
}
const assistantDialog = document.getElementById('assistant-dialog');
const assistantLauncher = document.getElementById('assistant-launcher');
const assistantInput = document.getElementById('assistant-input');
const assistantForm = document.getElementById('assistant-form');
const assistantMessages = document.getElementById('assistant-messages');
const assistantStatus = document.getElementById('assistant-status');
const chatHistory = [];
let assistantBusy = false;
// Phones: a welcome screen (glowing eyes + smile) greets the visitor each time the chat opens.
const phoneChat = window.matchMedia('(max-width: 640px), (max-height: 500px)');
let nelonWelcome;
if (assistantDialog) {
  nelonWelcome = document.createElement('div');
  nelonWelcome.className = 'nelon-welcome is-hidden is-gone';
  nelonWelcome.innerHTML = '<span class="nelon-orb" aria-hidden="true"><svg class="nelon-eyes-svg" width="24" height="24" viewBox="0 0 24 24"><g class="nelon-look"><g class="nelon-blink"><rect x="5" y="6" width="5" height="8" rx="2.5"/><rect x="14" y="6" width="5" height="8" rx="2.5"/></g></g><path class="nelon-smile" d="M7.5 17.2q4.5 3.6 9 0"/></svg></span>'
    + '<h2>Welcome!</h2><p>I’m Nelon AI, the Axis Inventive project guide. Let’s bring your idea to life.</p>'
    + '<button type="button">Start chatting</button>';
  assistantDialog.append(nelonWelcome);
  nelonWelcome.querySelector('button').addEventListener('click', () => {
    nelonWelcome.classList.add('is-hidden');
    setTimeout(() => { nelonWelcome.classList.add('is-gone'); assistantDialog.scrollTop = 0; }, 450);
    assistantInput.focus({ preventScroll: true });
  });
}
assistantLauncher?.addEventListener('click', () => {
  assistantDialog.showModal();
  if (phoneChat.matches && nelonWelcome) {
    // Show the welcome screen (fresh, so its animation replays), then let the visitor start.
    nelonWelcome.classList.remove('is-gone'); nelonWelcome.classList.add('is-hidden'); void nelonWelcome.offsetWidth; nelonWelcome.classList.remove('is-hidden'); assistantDialog.scrollTop = 0;
    nelonWelcome.querySelector('button').focus();
  } else assistantInput.focus();
});
document.getElementById('assistant-close')?.addEventListener('click', () => assistantDialog.close());
// Phones: when the keyboard opens, shrink the full-screen chat to the space above it,
// so the message box sits right on top of the keyboard and stays visible.
const keyboardView = window.visualViewport;
function fitChatAboveKeyboard() {
  if (!assistantDialog?.open || !keyboardView || !phoneChat.matches) return;
  const zoom = parseFloat(document.documentElement.style.zoom) || 1;
  assistantDialog.style.setProperty('--chat-h', (keyboardView.height / zoom) + 'px');
  assistantDialog.style.setProperty('--chat-top', (keyboardView.offsetTop / zoom) + 'px');
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
}
keyboardView?.addEventListener('resize', fitChatAboveKeyboard);
keyboardView?.addEventListener('scroll', fitChatAboveKeyboard);
assistantInput?.addEventListener('focus', () => setTimeout(fitChatAboveKeyboard, 250));
assistantDialog?.addEventListener('close', () => { assistantDialog.style.removeProperty('--chat-h'); assistantDialog.style.removeProperty('--chat-top'); });
assistantDialog?.addEventListener('close', () => assistantLauncher.focus());
function chatBubble(text, role) {
  const message = document.createElement('p');
  message.className = `chat-message chat-${role}`;
  message.textContent = text; // Untrusted model output is always plain text.
  assistantMessages.append(message);
  assistantMessages.scrollTop = assistantMessages.scrollHeight;
}
async function sendAssistantMessage(text) {
  const content = text.trim();
  if (!content || assistantBusy) return;
  assistantBusy = true;
  assistantForm.querySelector('button').disabled = true;
  document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = true; });
  chatBubble(content, 'user');
  assistantInput.value = '';
  assistantStatus.textContent = '';
  const typing = document.createElement('div');
  typing.className = 'chat-typing'; typing.setAttribute('aria-label', 'Nelon AI is typing');
  typing.innerHTML = '<span></span><span></span><span></span>';
  assistantMessages.append(typing); assistantMessages.scrollTop = assistantMessages.scrollHeight;
  const pending = { role: 'user', content };
  try {
    const data = await axisPost('/api/chat', { messages: [...chatHistory.slice(-10), pending] });
    if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('No answer arrived. Please try again.');
    chatHistory.push(pending, { role: 'assistant', content: data.reply });
    chatHistory.splice(0, Math.max(0, chatHistory.length - 10));
    chatBubble(data.reply, 'assistant');
    assistantStatus.textContent = '';
  } catch (error) {
    assistantStatus.textContent = error instanceof TypeError ? 'The assistant is unavailable. You can reach the team on WhatsApp below.' : error.message;
    assistantInput.value = content;
  } finally {
    typing.remove();
    assistantBusy = false;
    assistantForm.querySelector('button').disabled = false;
    document.querySelectorAll('[data-prompt]').forEach(button => { button.disabled = false; });
    if (assistantDialog.open) assistantInput.focus();
  }
}
assistantForm?.addEventListener('submit', event => { event.preventDefault(); sendAssistantMessage(assistantInput.value); });
assistantInput?.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); sendAssistantMessage(assistantInput.value); }
});
document.querySelectorAll('[data-prompt]').forEach(button => button.addEventListener('click', () => sendAssistantMessage(button.dataset.prompt)));

/* Feature Flipper / How It Works interactive expansion */
const flipperCards = document.querySelectorAll('.flipper-card');
if (flipperCards.length) {
  function toggleFlipper(cardToToggle) {
    const isCurrentlyActive = cardToToggle.classList.contains('is-active');
    flipperCards.forEach(c => {
      c.classList.remove('is-active');
      c.setAttribute('aria-expanded', 'false');
    });
    if (!isCurrentlyActive) {
      cardToToggle.classList.add('is-active');
      cardToToggle.setAttribute('aria-expanded', 'true');
    }
  }

  flipperCards.forEach(card => {
    card.addEventListener('click', (event) => {
      toggleFlipper(card);
    });

    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggleFlipper(card);
      }
    });

    const actionBtn = card.querySelector('.flipper-action-btn');
    if (actionBtn) {
      // The arrow is a link to the step's own page: let it navigate, don't toggle the card.
      actionBtn.addEventListener('click', (event) => event.stopPropagation());
      actionBtn.addEventListener('keydown', (event) => event.stopPropagation());
    }
  });
}
// ---- "Your vision" showcase cards ----
// Each card crossfades through its images every few seconds (staggered per card).
// Autoplay pauses while the card is hovered or focused, stops when off screen,
// and is off for reduced motion. The dots still pick an image by hand.
const showcaseMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('.showcase-gallery').forEach((gallery, cardIndex) => {
  const card = gallery.closest('.showcase-card');
  const images = [...gallery.querySelectorAll(':scope > img')];
  const buttons = [...gallery.querySelectorAll('[data-showcase-image]')];
  let current = 0, held = false, onScreen = false;
  const show = index => {
    current = (index + images.length) % images.length;
    images.forEach((image, i) => {
      image.classList.toggle('is-active', i === current);
      if (i === current) { image.loading = 'eager'; image.removeAttribute('aria-hidden'); }
      else image.setAttribute('aria-hidden', 'true');
    });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
  };
  buttons.forEach((button, index) => button.addEventListener('click', () => show(index)));
  card?.addEventListener('mouseenter', () => { held = true; });
  card?.addEventListener('mouseleave', () => { held = false; });
  card?.addEventListener('focusin', () => { held = true; });
  card?.addEventListener('focusout', () => { held = false; });
  if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; }).observe(gallery);
  setTimeout(() => setInterval(() => {
    if (onScreen && !held && !showcaseMotion.matches && !document.hidden) show(current + 1);
  }, 4800), cardIndex * 1400);
});

// Phones/tablets: "Book a call" lives inside the menu with the other links.
(() => {
  const cta = document.querySelector('.header-inner > .nav-cta');
  const nav = document.getElementById('site-nav');
  if (!cta || !nav || nav.querySelector('.nav-cta-menu')) return;
  const copy = document.createElement('button');
  copy.type = 'button';
  copy.className = 'nav-cta-menu';
  copy.textContent = cta.textContent.trim() || 'Book a call';
  copy.addEventListener('click', () => {
    const toggle = document.getElementById('menu-toggle');
    if (toggle && toggle.getAttribute('aria-expanded') === 'true') toggle.click();
    cta.click();
  });
  nav.append(copy);
})();

// How It Works: the whole card opens its step page (the arrow buttons were removed).
document.querySelectorAll('.flipper-card[data-href]').forEach((card) => {
  card.style.cursor = 'pointer';
  card.setAttribute('role', 'link');
  card.tabIndex = 0;
  const go = () => { window.location.href = card.dataset.href; };
  card.addEventListener('click', (e) => { e.stopImmediatePropagation(); go(); }, true);
  card.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }, true);
});
