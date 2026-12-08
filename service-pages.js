// Dedicated service pages and the shared portfolio gallery.
const aboutCollage = document.querySelector('.studio-collage');
if (aboutCollage) {
  const office = aboutCollage.querySelector('.studio-collage-main img');
  const meeting = aboutCollage.querySelector('.studio-collage-side figure img');
  if (office) {
    office.src = 'assets/about/corporate-office-exterior.svg';
    office.alt = 'Corporate office exterior in neutral daylight';
  }
  if (meeting) {
    meeting.src = 'assets/about/developer-client-video-call.svg';
    meeting.alt = 'Developer listening to a client on a video call';
  }
}
const selectedService = new URLSearchParams(location.search).get('service');
const inquirySelect = document.querySelector('#contact-form select[name="service"]');
if (inquirySelect && selectedService && [...inquirySelect.options].some(option => option.value === selectedService)) inquirySelect.value = selectedService;

const galleryButtons = [...document.querySelectorAll('[data-gallery-filter]')];
const portfolioGrid = document.querySelector('#portfolio-grid');
if (portfolioGrid && galleryButtons.length) {
  const cards = [...portfolioGrid.querySelectorAll('[data-gallery-card]')];
  const cardsByService = new Map();
  for (const card of cards) {
    const service = card.dataset.category;
    if (!cardsByService.has(service)) cardsByService.set(service, []);
    cardsByService.get(service).push(card);
  }
  for (const [service, group] of cardsByService) {
    const selected = group.find(card => card.querySelector('img[src*="/banners/"][src$="-01.jpg"]')) || group[0];
    group[0].before(selected);
    for (const card of group) {
      if (card !== selected) card.remove();
    }
    if (service === 'virtual-staging' && !selected.querySelector('img[src*="/banners/"]')) {
      const image = selected.querySelector('img') || document.createElement('img');
      image.src = 'assets/banners/virtual-staging-01.jpg';
      image.alt = 'Virtual Staging';
      if (!image.parentElement) selected.firstElementChild.prepend(image);
    }
  }
}
const galleryCards = [...document.querySelectorAll('[data-gallery-card]')];
let galleryCategory = galleryButtons.some(button => button.dataset.galleryFilter === selectedService) ? selectedService : 'all';
const portfolioMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
// Show only the cards in the chosen category; animate the grid in when asked.
function filterPortfolio(animate = false) {
  let count = 0;
  galleryCards.forEach(card => {
    card.hidden = galleryCategory !== 'all' && card.dataset.category !== galleryCategory;
    if (!card.hidden) count++;
  });
  galleryButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.galleryFilter === galleryCategory)));
  const empty = document.getElementById('portfolio-empty');
  if (empty) empty.hidden = count > 0;
  const caseHeading = document.querySelector('.case-heading');
  const panel = count ? (document.getElementById('portfolio-grid') || document.getElementById('portfolio-work')) : empty;
  if (animate && panel && !portfolioMotion.matches) {
    panel.getAnimations().forEach(animation => animation.cancel());
    panel.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 450, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
}
galleryButtons.forEach(button => button.addEventListener('click', () => {
  if (galleryCategory === button.dataset.galleryFilter) return;
  galleryCategory = button.dataset.galleryFilter;
  filterPortfolio(true);
}));
if (galleryButtons.length) filterPortfolio();

const projectDialog = document.getElementById('portfolio-detail');
const projectContent = document.getElementById('project-detail-content');
let projectTrigger;
let disposeTour;
let activeProject;
let projectNavigation;
const visibleProjects = () => [...document.querySelectorAll('[data-project-target]')].filter(button => !button.closest('[data-gallery-card]')?.hidden);
// Reorders a cloned project into page order: header, framed media, then the article body.
function layoutProjectPage(root) {
  const copy = root.querySelector(':scope > .project-detail-copy');
  const art = root.querySelector(':scope > .portfolio-art');
  if (!copy) return;
  const head = document.createElement('header');
  head.className = 'project-page-head';
  // Leading label, title, intro paragraph and caption form the page header.
  while (copy.firstElementChild && copy.firstElementChild.matches('.detail-label, h2, p')) head.append(copy.firstElementChild);
  const media = document.createElement('figure');
  media.className = 'project-page-media';
  if (art) media.append(art);
  // Project details strip (Service / Project / Deliverable / Studio), built from the label and caption.
  const label = head.querySelector('.detail-label');
  const caption = head.querySelector('.project-caption');
  const service = (label?.textContent || '').split(' / ')[0].trim();
  const [projectName, deliverable] = (caption?.textContent || '').split(' / ').map(part => part.trim());
  const details = document.createElement('dl');
  details.className = 'project-meta';
  [['Service', service], ['Project', projectName], ['Deliverable', deliverable], ['Studio', 'Axis Inventive']].forEach(([term, value]) => {
    if (!value) return;
    const item = document.createElement('div');
    const dt = document.createElement('dt'); dt.textContent = term;
    const dd = document.createElement('dd');
    // ALL-CAPS captions become Title Case; others just get a capital first letter.
    dd.textContent = value === value.toUpperCase() ? value.toLowerCase().replace(/(^|\s)(\S)/g, (m, s, c) => s + c.toUpperCase()) : value.charAt(0).toUpperCase() + value.slice(1);
    item.append(dt, dd); details.append(item);
  });
  caption?.remove();
  if (label) label.textContent = service || label.textContent;
  root.querySelector(':scope > .project-detail-copy')?.before(details);
  if (art) {
    // The header sits on top of the image, like a page hero.
    media.classList.add('has-title');
    media.append(head);
    root.prepend(media);
  } else {
    media.remove();
    root.prepend(head);
  }
}
// Sticky top bar, created once per dialog: studio logo, breadcrumbs and a back button.
let projectTopbar;
function ensureProjectTopbar() {
  if (projectTopbar || !projectDialog) return;
  projectTopbar = document.createElement('div');
  projectTopbar.className = 'project-topbar';
  const logo = document.querySelector('.site-header .studio-logo-link')?.cloneNode(true);
  const crumbs = document.createElement('nav');
  crumbs.className = 'project-crumbs'; crumbs.setAttribute('aria-label', 'Breadcrumb');
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'project-back'; back.innerHTML = '<span aria-hidden="true">←</span> Back';
  back.addEventListener('click', () => projectDialog.close());
  if (logo) projectTopbar.append(logo);
  projectTopbar.append(crumbs, back);
  const close = projectDialog.querySelector('.project-dialog-close');
  if (close) projectTopbar.append(close);
  projectDialog.prepend(projectTopbar);
}
function finishProjectPage(button) {
  ensureProjectTopbar();
  const title = projectContent.querySelector('.project-meta div:nth-child(2) dd')?.textContent || projectContent.querySelector('#project-detail-title')?.textContent || '';
  const service = projectContent.querySelector('.detail-label')?.textContent || '';
  const crumbs = projectTopbar?.querySelector('.project-crumbs');
  if (crumbs) {
    crumbs.replaceChildren();
    const home = document.createElement('a'); home.href = 'index.html'; home.textContent = 'Home';
    const sep = () => { const s = document.createElement('span'); s.textContent = '/'; s.setAttribute('aria-hidden', 'true'); return s; };
    const svc = document.createElement('span'); svc.textContent = service;
    const current = document.createElement('span'); current.textContent = title; current.setAttribute('aria-current', 'page');
    crumbs.append(home, sep(), svc, sep(), current);
  }
  // Previous / next project, like the end of a normal case-study page.
  const entries = visibleProjects();
  if (entries.length < 2) return;
  const index = entries.indexOf(button);
  const nameOf = entry => document.getElementById(entry.dataset.projectTarget)?.content.querySelector('#project-detail-title')?.textContent || 'Project';
  const pager = document.createElement('nav');
  pager.className = 'project-pager'; pager.setAttribute('aria-label', 'More projects');
  // With only two projects, previous and next are the same one, so show just "Next".
  [[-1, 'Previous project', '←'], [1, 'Next project', '→']].filter(([step]) => entries.length > 2 || step > 0).forEach(([step, text, arrow]) => {
    const target = entries[(index + step + entries.length) % entries.length];
    const link = document.createElement('button');
    link.type = 'button'; link.className = step < 0 ? 'project-pager-prev' : 'project-pager-next';
    const small = document.createElement('small'); small.textContent = step < 0 ? arrow + ' ' + text : text + ' ' + arrow;
    const strong = document.createElement('strong'); strong.textContent = nameOf(target);
    link.append(small, strong);
    link.addEventListener('click', () => showProject(target, step));
    pager.append(link);
  });
  projectContent.append(pager);
}
function showProject(button, direction = 0) {
  const template = document.getElementById(button.dataset.projectTarget);
  if (!template?.content || !projectDialog || !projectContent) return;
  disposeTour?.();
  projectContent.replaceChildren(template.content.cloneNode(true));
  layoutProjectPage(projectContent);
  activeProject = button;
  finishProjectPage(button);
  if (!projectDialog.open) { projectTrigger = button; projectDialog.showModal(); }
  projectDialog.scrollTop = 0;
  disposeTour = window.mountAxisTour?.(projectContent.querySelector('[data-panorama]'));
  if (projectNavigation) {
    const entries = visibleProjects();
    projectNavigation.hidden = entries.length < 2;
    projectNavigation.querySelector('[data-viewer-status]').textContent = `${entries.indexOf(button) + 1} / ${entries.length}`;
  }
  if (direction && !portfolioMotion.matches) projectContent.animate([{ opacity: 0, transform: `translateX(${direction * 35}px)` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 350, easing: 'ease-out' });
}
document.querySelectorAll('[data-project-target]').forEach(button => button.addEventListener('click', () => {
  showProject(button);
}));
if (document.querySelector('.all-portfolio') && projectDialog) {
  projectNavigation = document.createElement('nav');
  projectNavigation.className = 'portfolio-viewer-navigation';
  projectNavigation.setAttribute('aria-label', 'Portfolio slideshow');
  projectNavigation.innerHTML = '<button type="button" data-viewer-prev aria-label="Previous project">←</button><span data-viewer-status role="status"></span><button type="button" data-viewer-next aria-label="Next project">→</button>';
  projectDialog.append(projectNavigation);
  const moveProject = direction => {
    const entries = visibleProjects();
    if (entries.length > 1) showProject(entries[(entries.indexOf(activeProject) + direction + entries.length) % entries.length], direction);
  };
  projectNavigation.querySelector('[data-viewer-prev]').addEventListener('click', () => moveProject(-1));
  projectNavigation.querySelector('[data-viewer-next]').addEventListener('click', () => moveProject(1));
  projectDialog.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.target.closest('canvas,input,textarea,select')) return;
    event.preventDefault();
    moveProject(event.key === 'ArrowRight' ? 1 : -1);
  });
}
document.querySelector('[data-close-project]')?.addEventListener('click', () => projectDialog.close());
projectDialog?.addEventListener('close', () => { disposeTour?.(); disposeTour = undefined; projectContent.replaceChildren(); projectTrigger?.focus(); });
projectDialog?.addEventListener('click', event => { if (event.target === projectDialog) {
  const r = projectDialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) projectDialog.close();
} });

// Project page atmosphere: slow smoke plus small glowing particles behind the text.
// Runs only while a project is open and pauses for reduced-motion visitors.
let stopAtmosphere;
function startAtmosphere() {
  if (!projectDialog || stopAtmosphere) return;
  const canvas = document.createElement('canvas');
  canvas.className = 'project-atmosphere';
  canvas.setAttribute('aria-hidden', 'true');
  projectDialog.prepend(canvas);
  const ctx = canvas.getContext('2d');
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  let width = 0, height = 0, frame = 0, last = performance.now();
  const resize = () => {
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * ratio; canvas.height = height * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  resize();
  window.addEventListener('resize', resize);

  const sprite = tone => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, `rgba(${tone},.5)`); grad.addColorStop(.5, `rgba(${tone},.18)`); grad.addColorStop(1, `rgba(${tone},0)`);
    g.fillStyle = grad; g.fillRect(0, 0, 256, 256); return c;
  };
  const smokeSprites = { dark: sprite('225,230,240'), light: sprite('90,100,120') };
  const rand = (a, b) => a + Math.random() * (b - a);
  const puff = initial => ({ x: rand(-.1, 1.1) * width, y: initial ? rand(0, height) : height + rand(60, 200), size: rand(220, 420), grow: rand(.12, .3), vx: rand(-.15, .15), vy: rand(-.35, -.12), life: initial ? rand(0, 500) : 0, max: rand(600, 900), angle: rand(0, 6.28), spin: rand(-.002, .002) });
  const spark = initial => ({ x: rand(0, width), y: initial ? rand(0, height) : height + 10, r: rand(.6, 2.2), vx: rand(-.2, .2), vy: rand(-.6, -.15), phase: rand(0, 6.28), twinkle: rand(.02, .06), hue: Math.random() < .35 ? 'blue' : 'white' });
  let puffs = [], sparks = [];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function draw(now) {
    // The dialog may not be laid out when this starts, so size and seed on the first real frame.
    if (canvas.clientWidth !== width || canvas.clientHeight !== height) resize();
    if (!puffs.length && width) { puffs = Array.from({ length: 20 }, () => puff(true)); sparks = Array.from({ length: 70 }, () => spark(true)); }
    const step = reduced ? 0 : Math.min(3, (now - last) / 16.67); last = now;
    const light = document.documentElement.dataset.theme === 'light';
    ctx.clearRect(0, 0, width, height);
    const smoke = light ? smokeSprites.light : smokeSprites.dark;
    for (let i = 0; i < puffs.length; i++) {
      const p = puffs[i];
      p.life += step; p.x += p.vx * step; p.y += p.vy * step; p.size += p.grow * step; p.angle += p.spin * step;
      const t = p.life / p.max;
      if (t >= 1) { puffs[i] = puff(false); continue; }
      ctx.globalAlpha = (light ? .3 : .45) * Math.min(1, t * 4) * (1 - t);
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle); ctx.drawImage(smoke, -p.size / 2, -p.size / 2, p.size, p.size); ctx.restore();
    }
    for (let i = 0; i < sparks.length; i++) {
      const s = sparks[i];
      s.x += (s.vx + Math.sin(now * .0007 + s.phase) * .15) * step; s.y += s.vy * step; s.phase += s.twinkle * step;
      if (s.y < -10 || s.x < -10 || s.x > width + 10) { sparks[i] = spark(false); continue; }
      const glow = .35 + .65 * (.5 + .5 * Math.sin(s.phase));
      const color = s.hue === 'blue' ? (light ? '23,92,211' : '87,155,255') : (light ? '40,48,64' : '255,255,255');
      ctx.globalAlpha = glow * (light ? .55 : .8);
      ctx.fillStyle = `rgb(${color})`;
      ctx.shadowColor = `rgba(${color},.9)`; ctx.shadowBlur = s.r * 6;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    if (!reduced) frame = requestAnimationFrame(draw);
  }
  frame = requestAnimationFrame(draw);
  stopAtmosphere = () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); canvas.remove(); stopAtmosphere = undefined; };
}
if (projectDialog) {
  // Canvas atmosphere (sparkles) is off: project pages use the same CSS smoke as the home page.
  projectDialog.addEventListener('close', () => stopAtmosphere?.());
}

// Case studies: thumbnails switch the main image; videos load only when played.
document.querySelectorAll('[data-case]').forEach(card => {
  const slides = [...card.querySelectorAll('[data-case-slide]')];
  const thumbs = [...card.querySelectorAll('[data-case-thumb]')];
  let current = 0;
  function show(index) {
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      if (i !== current) slide.querySelector('iframe')?.remove();
      if (i !== current && slide.dataset.played) { slide.querySelector('.case-video').hidden = false; delete slide.dataset.played; }
      slide.hidden = i !== current;
    });
    thumbs.forEach((thumb, i) => thumb.setAttribute('aria-pressed', String(i === current)));
    if (counter) counter.textContent = `${current + 1} / ${slides.length}`;
  }
  thumbs.forEach(thumb => thumb.addEventListener('click', () => show(Number(thumb.dataset.caseThumb))));

  // Round ‹ › buttons on the sides of the image (instead of the thumbnail strip), plus swipe on touch screens.
  let counter = null;
  const stage = card.querySelector('.case-stage');
  if (stage && slides.length > 1) {
    card.classList.add('has-case-arrows');
    const arrow = (direction, label, symbol) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `case-arrow case-arrow-${direction < 0 ? 'prev' : 'next'}`;
      button.setAttribute('aria-label', label);
      button.innerHTML = `<span aria-hidden="true">${symbol}</span>`;
      button.addEventListener('click', () => show(current + direction));
      stage.append(button);
    };
    arrow(-1, 'Previous image', '‹');
    arrow(1, 'Next image', '›');
    counter = document.createElement('span');
    counter.className = 'case-position';
    counter.setAttribute('aria-live', 'polite');
    stage.append(counter);
    show(0);
    let startX = null;
    stage.addEventListener('touchstart', event => { startX = event.touches[0].clientX; }, { passive: true });
    stage.addEventListener('touchend', event => {
      if (startX === null) return;
      const moved = event.changedTouches[0].clientX - startX;
      if (Math.abs(moved) > 40) show(current + (moved < 0 ? 1 : -1));
      startX = null;
    });
  }
});
document.addEventListener('click', event => {
  const poster = event.target.closest('[data-youtube]');
  if (!poster) return;
  const frame = document.createElement('iframe');
  frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(poster.dataset.youtube) + '?autoplay=1&rel=0';
  frame.title = poster.getAttribute('aria-label') || 'Video';
  frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';
  poster.hidden = true;
  poster.parentElement.dataset.played = '1';
  poster.after(frame);
});

// Service slider: "View project" / "Play video" opens the work in a viewer on this page.
(() => {
  if (!document.querySelector('[data-work-view]')) return;
  const viewer = document.createElement('dialog');
  viewer.className = 'work-viewer';
  viewer.setAttribute('aria-label', 'Project viewer');
  viewer.innerHTML = '<button type="button" class="work-viewer-close" aria-label="Close viewer">×</button><div class="work-viewer-stage"></div><div class="work-viewer-caption"><span class="work-viewer-client"></span><strong class="work-viewer-title"></strong></div>';
  document.body.append(viewer);
  const stage = viewer.querySelector('.work-viewer-stage');
  const close = () => viewer.close();
  viewer.querySelector('.work-viewer-close').addEventListener('click', close);
  viewer.addEventListener('click', event => { if (event.target === viewer) close(); });
  viewer.addEventListener('close', () => { stage.replaceChildren(); document.documentElement.classList.remove('work-viewer-open'); });
  const img = (src, alt, label) => {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = src; image.alt = alt;
    figure.append(image);
    if (label) { const tag = document.createElement('span'); tag.textContent = label; figure.append(tag); }
    return figure;
  };
  document.addEventListener('click', event => {
    const button = event.target.closest('[data-work-view]');
    if (!button) return;
    const { youtubeId, before, after, full, title, client, alt } = button.dataset;
    stage.className = 'work-viewer-stage';
    if (youtubeId) {
      stage.classList.add('is-video');
      const frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(youtubeId) + '?autoplay=1&rel=0';
      frame.title = title || 'Video';
      frame.allow = 'accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      stage.replaceChildren(frame);
    } else if (before) {
      stage.classList.add('is-pair');
      stage.replaceChildren(img(before, alt + ' before', 'Before'), img(after, alt + ' after', 'After'));
    } else {
      stage.replaceChildren(img(full, alt || title, ''));
    }
    viewer.querySelector('.work-viewer-title').textContent = title || '';
    viewer.querySelector('.work-viewer-client').textContent = client || '';
    viewer.querySelector('.work-viewer-client').hidden = !client;
    document.documentElement.classList.add('work-viewer-open');
    viewer.showModal();
  });
})();

// Slider: load every image as the slider approaches, so nothing appears blank as it scrolls in.
document.querySelectorAll('.work-marquee').forEach(marquee => {
  const load = () => marquee.querySelectorAll('img[loading="lazy"]').forEach(image => { image.loading = 'eager'; });
  if (!('IntersectionObserver' in window)) return load();
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) { load(); observer.disconnect(); }
  }, { rootMargin: '600px 0px' });
  observer.observe(marquee);
});

// Work slider: no auto-scroll. Swipe or use the arrow buttons instead.
document.querySelectorAll('.work-marquee').forEach(marquee => {
  const track = marquee.querySelector('.work-marquee-track');
  if (!track || marquee.dataset.arrows) return;
  marquee.dataset.arrows = '1';
  marquee.classList.add('is-manual');
  track.querySelectorAll('.work-marquee-item[aria-hidden="true"]').forEach(copy => copy.remove());
  const step = () => {
    const item = track.querySelector('.work-marquee-item');
    return item ? item.getBoundingClientRect().width + 16 : 320;
  };
  const make = (dir, label, symbol) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `work-arrow work-arrow-${dir}`;
    button.setAttribute('aria-label', label);
    button.textContent = symbol;
    button.addEventListener('click', () => marquee.scrollBy({ left: dir === 'next' ? step() : -step(), behavior: 'smooth' }));
    return button;
  };
  const wrap = document.createElement('div');
  wrap.className = 'work-slider';
  marquee.parentNode.insertBefore(wrap, marquee);
  wrap.append(marquee);
  const prev = make('prev', 'Previous project', '‹');
  const next = make('next', 'Next project', '›');
  wrap.append(prev, next);
  const update = () => {
    const max = marquee.scrollWidth - marquee.clientWidth - 2;
    prev.disabled = marquee.scrollLeft <= 2;
    next.disabled = marquee.scrollLeft >= max;
    wrap.classList.toggle('no-overflow', max <= 0);
  };
  marquee.addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  window.addEventListener('resize', update);
  update();
});

// Project cards with a website link: clicking the image or video opens that link.
document.querySelectorAll('[data-case]').forEach(card => {
  const link = card.querySelector('.case-actions a[href^="http"]');
  const stage = card.querySelector('.case-stage');
  if (!link || !stage) return;
  card.classList.add('has-case-link');
  stage.addEventListener('click', event => {
    if (event.target.closest('.case-arrow')) return;
    if (!event.target.closest('.case-slide')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    window.open(link.href, '_blank', 'noopener');
  }, true);
});
