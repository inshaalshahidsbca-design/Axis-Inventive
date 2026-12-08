// Generates the service pages, portfolio, services, about and contact pages from
// portfolio-content.json plus the header/footer in index.html. Run: npm run build:pages
import { readFile, writeFile } from 'node:fs/promises';
import { PAGE_DEFAULTS } from './page-text.mjs';
const root = new URL('./', import.meta.url);
const content = JSON.parse(await readFile(new URL('portfolio-content.json', root), 'utf8'));
const { services } = content;
// Page headings and labels (admin → Page text); empty values use the defaults.
const T = Object.fromEntries(Object.entries(PAGE_DEFAULTS).map(([key, value]) => [key, String(content.pages?.[key] || value)]));
const home = await readFile(new URL('index.html', root), 'utf8');
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const richText = value => esc(value).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
// Admin headings: new line = <br>, _words_ = highlighted (em or span, depending on the design).
const head = (value, tag = 'em') => esc(value).replace(/_(.+?)_/g, `<${tag}>$1</${tag}>`).replace(/\r?\n/g, '<br>');
const brText = value => esc(value).replace(/\r?\n/g, '<br>');
const pagePath = service => `service-${service.slug}.html`;
const inquiry = service => `contact.html?service=${encodeURIComponent(service.name)}#inquiry`;
// Keep source copy intact; services without a project use their existing content
// in the same project-card presentation as Architecture Visualization.
const allProjects = services.flatMap(service => {
  const projects = service.projects.length ? service.projects : [{
    id: `${service.slug}-overview`, title: service.name, kind: 'original',
    description: service.description, art: service.art, image: service.image || '',
    imageAlt: service.imageAlt || service.name, caption: service.imageCaption || service.tag
  }];
  return projects.map((project, index) => ({ ...project, service, includeServiceDetails: index === 0 }));
});
function links(markup) {
  return markup.replace(/href="#([^\"]+)"/g, (full, id) => {
    const service = services.find(item => item.anchor === id);
    if (service) return `href="${pagePath(service)}"`;
    if (['top', 'main'].includes(id)) return full;
    if (id === 'about') return 'href="about.html"';
    if (id === 'contact') return 'href="contact.html"';
    if (id === 'services') return 'href="services.html"';
    if (id === 'works') return 'href="portfolio.html"';
    return `href="index.html${id === 'home' ? '' : '#' + id}"`;
  });
}
const header = links(home.match(/  <header class="site-header"[\s\S]*?<\/header>/)[0]);
const footerStart = home.indexOf('<footer');
if (footerStart === -1) throw Error('Homepage footer is missing.');
const tail = links(home.slice(footerStart));
function art(kind, image = '', alt = '') {
  if (image) {
    if (!/^assets\/[\w./-]+\.(png|jpe?g|webp)$/i.test(image) || image.includes('..')) throw Error('Use an image path inside assets/.');
    return `<div class="portfolio-art art-image"><img src="${esc(image)}" alt="${esc(alt)}" loading="lazy"></div>`;
  }
  const architecture = '<div class="sun"></div><div class="building"><span></span><span></span><span></span></div><div class="ground"></div>';
  const spatial = '<div class="spatial-light"></div><div class="spatial-arch arch-one"></div><div class="spatial-arch arch-two"></div><div class="spatial-arch arch-three"></div>';
  const dashboard = '<div class="demo-window"><div class="demo-bar"><i></i><i></i><i></i><span>AXIS / WORKSPACE</span></div><div class="demo-layout"><div class="demo-sidebar"><b></b><i></i><i></i><i></i></div><div class="demo-main"><span class="demo-label">A clearer overview.</span><div class="demo-stats"><i></i><i></i><i></i></div><div class="demo-chart"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="demo-lines"><i></i><i></i></div></div></div></div>';
  const web = '<div class="demo-browser"><div class="demo-bar"><i></i><i></i><i></i></div><div class="demo-web-nav">STUDIO / OBJECTS <span>EXPLORE ↗</span></div><div class="demo-web-hero"><p>Thoughtfully<br><em>made.</em></p><span class="demo-sculpture"></span></div><div class="demo-web-bottom"><i></i><i></i><i></i></div></div>';
  const configurator = '<div class="config-model"></div><div class="config-toolbar"><span>MAKE IT YOURS</span><i></i><i></i><i></i></div>';
  const tour = spatial + '<span class="tour-spot spot-one">+</span><span class="tour-spot spot-two">+</span><div class="tour-caption">EXPLORE THE SPACE <span>360°</span></div>';
  const motion = '<div class="film-frame"><span></span><span></span><span></span></div><div class="film-play">▷</div><div class="film-timeline"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>';
  const staging = '<div class="staging-room"><div class="room-window"></div><div class="room-sofa"></div><div class="room-table"></div><div class="room-art"></div><span>SPACE / POSSIBILITY</span></div>';
  const markup = { architecture, spatial, dashboard, interface: dashboard, search: dashboard, web, configurator, tour, motion, staging, car: configurator }[kind] || architecture;
  const base = ['tour'].includes(kind) ? 'spatial' : kind;
  return `<div class="portfolio-art work-art art-${esc(base)} visual-${esc(kind)}" aria-hidden="true">${markup}</div>`;
}
function card(project, compact = false) {
  const service = project.service;
  return `<article class="portfolio-card${compact ? ' compact-card' : ''}" data-gallery-card data-category="${esc(service.slug)}" data-kind="${esc(project.kind)}">${art(project.art, project.cardImage || project.image, project.cardImageAlt || project.imageAlt || project.title + ' — illustrative cover')}<div class="portfolio-card-body"><div class="portfolio-card-meta"><span>${esc(service.tag)}</span><span class="entry-kind">${project.kind === 'original' ? 'Portfolio entry' : 'Concept example'}</span></div><h3>${esc(project.title)}</h3><p>${esc(project.description)}</p><button class="portfolio-open" type="button" data-project-target="detail-${esc(project.id)}" aria-haspopup="dialog" aria-controls="portfolio-detail">View ${project.kind === 'original' ? 'project' : 'concept'} <span aria-hidden="true">↗</span><span class="sr-only">: ${esc(project.title)}</span></button></div></article>`;
}
function panorama(project) {
  return `<section class="mini-tour" data-panorama="${esc(project.panorama)}" aria-label="Interactive 360-degree gallery demo"><canvas tabindex="0" role="img" aria-label="360-degree gallery. Drag to look around or use arrow keys. Use plus and minus to zoom."></canvas><p class="tour-status" role="status">Loading 360° view…</p><div class="tour-controls" aria-label="Tour controls"><button type="button" data-tour-action="left" aria-label="Look left">←</button><button type="button" data-tour-action="right" aria-label="Look right">→</button><button type="button" data-tour-action="up" aria-label="Look up">↑</button><button type="button" data-tour-action="down" aria-label="Look down">↓</button><button type="button" data-tour-action="in" aria-label="Zoom in">+</button><button type="button" data-tour-action="out" aria-label="Zoom out">−</button><button type="button" data-tour-action="reset">Reset</button></div></section>`;
}
function serviceDetails(project) {
  if (!project.includeServiceDetails) return '';
  const service = project.service;
  const paragraphs = (Array.isArray(service.overview) ? service.overview : [service.overview]).filter(value => value && value !== project.overview && value !== project.overviewExtra);
  const steps = (service.processDetails || []).filter(step => !(project.benefits || []).some(benefit => benefit.title === step.title && benefit.description === step.description));
  const overview = paragraphs.length ? `<h3>${esc(service.overviewHeading)}</h3>${paragraphs.map(value => `<p>${richText(value)}</p>`).join('')}` : '';
  const process = steps.length ? `${service.processKicker ? `<p class="detail-label">${esc(service.processKicker)}</p>` : ''}<h3>${esc(service.processHeading || 'Our Work Process')}</h3><div class="project-benefits">${steps.map(step => `<section><h4>${esc(step.title)}</h4><p>${esc(step.description)}</p></section>`).join('')}</div>` : '';
  const comparison = service.comparison ? `<section class="project-comparison"><h3>SEE THE TRANSFORMATION</h3><div class="staging-comparison-grid"><figure><img src="${esc(service.comparison.before)}" alt="Property exterior before virtual enhancement" loading="lazy"><figcaption>Before</figcaption></figure><figure><img src="${esc(service.comparison.after)}" alt="Property exterior after virtual enhancement" loading="lazy"><figcaption>After</figcaption></figure></div></section>` : '';
  return overview + comparison + process;
}
function caseSlide(slide, service, index, eager) {
  const lazy = eager && index === 0 ? 'decoding="async"' : 'loading="lazy" decoding="async"';
  if (slide.video) return `<button type="button" class="case-video" data-youtube="${esc(slide.video)}" aria-label="Play ${esc(service.name)} video"><img src="https://i.ytimg.com/vi/${esc(slide.video)}/hqdefault.jpg" alt="" ${lazy}><span class="case-play" aria-hidden="true"></span></button>`;
  if (slide.before) return `<div class="case-pair"><figure><img src="${esc(slide.before)}" alt="${esc(slide.alt)} before virtual staging" ${lazy}><span>Before</span></figure><figure><img src="${esc(slide.after)}" alt="${esc(slide.alt)} after virtual staging" ${lazy}><span>After</span></figure></div>`;
  return `<img src="${esc(slide.image)}" alt="${esc(slide.alt || service.name)}" ${lazy}>`;
}
function caseThumb(slide) { return slide.video ? `https://i.ytimg.com/vi/${slide.video}/mqdefault.jpg` : slide.after || slide.image; }
function caseCard(service, item, index) {
  const many = item.slides.length > 1;
  const slides = item.slides.map((slide, i) => `<div class="case-slide" data-case-slide="${i}"${i ? ' hidden' : ''}>${caseSlide(slide, service, i, true)}</div>`).join('');
  const thumbs = many ? `<div class="case-thumbs" role="group" aria-label="${esc(item.title)} images">${item.slides.map((slide, i) => `<button type="button" data-case-thumb="${i}" aria-pressed="${i === 0}" aria-label="Show item ${i + 1} of ${item.slides.length}"><img src="${esc(caseThumb(slide))}" alt="" loading="lazy" decoding="async"></button>`).join('')}</div>` : '';
  const count = many ? `<span class="case-count">${item.slides.length} ${item.slides[0].video ? 'videos' : item.slides[0].before ? 'rooms' : 'images'}</span>` : '';
  return `<article class="case-card${index % 2 ? ' case-flip' : ''}" data-gallery-card data-category="${esc(service.slug)}" data-case><div class="case-media"><div class="case-stage">${slides}${count}</div>${thumbs}</div><div class="case-copy"><div class="case-meta"><span>${esc(service.name)}</span><span>${esc(item.client)}</span></div><h3>${esc(item.title)}</h3><p class="case-label">${esc(T.caseHelpedLabel)}</p><p>${esc(item.summary)}</p><ul>${item.points.map(point => `<li>${esc(point)}</li>`).join('')}</ul><div class="case-actions">${item.link ? `<a class="button button-primary" href="${esc(item.link)}" target="_blank" rel="noopener">${esc(item.linkLabel)} <span aria-hidden="true">↗</span></a>` : ''}<a class="inline-arrow" href="${esc(inquiry(service))}">${esc(T.caseSimilarLabel)} <span aria-hidden="true">↗</span></a></div></div></article>`;
}
function caseStudies(list) {
  let i = 0;
  return `<div class="case-list" id="portfolio-work">${list.flatMap(service => (service.cases || []).map(item => caseCard(service, item, i++))).join('')}</div>`;
}
function serviceSlides(service, project) {
  const fromCases = (service.cases || []).flatMap(item => item.slides.map(slide => ({
    src: slide.video ? `https://i.ytimg.com/vi/${slide.video}/hqdefault.jpg` : slide.after || slide.image,
    alt: slide.alt || item.title, title: item.title, client: item.client, link: item.link || '', linkLabel: item.linkLabel || '', video: slide.video || '', full: slide.image || '', before: slide.before || '', after: slide.after || '' })));
  const fallback = [service.heroImage, project.image, service.image, project.cardImage].filter(Boolean)
    .filter((src, i, all) => all.indexOf(src) === i).map(src => ({ src, alt: service.name, title: service.name, client: '', video: '', full: src, before: '', after: '' }));
  let slides = fromCases.length ? fromCases : fallback;
  while (slides.length < 8) slides = slides.concat(slides);
  return slides;
}
function serviceMarquee(service, project) {
  const slides = serviceSlides(service, project);
  const item = (slide, hidden) => `<figure class="work-marquee-item"${hidden ? ' aria-hidden="true"' : ''}><img src="${esc(slide.src)}" alt="${hidden ? '' : esc(slide.alt)}" loading="lazy" decoding="async">${slide.link ? `<a class="work-marquee-view" href="${esc(slide.link)}" target="_blank" rel="noopener"${hidden ? ' tabindex="-1"' : ''}><span class="work-marquee-view-label">${esc(slide.linkLabel || 'Visit website')} <span aria-hidden="true">↗</span></span><span class="sr-only">: ${esc(slide.title)} (opens in a new tab)</span></a>` : `<button type="button" class="work-marquee-view" data-work-view data-title="${esc(slide.title)}" data-client="${esc(slide.client)}" data-alt="${esc(slide.alt)}"${slide.video ? ` data-youtube-id="${esc(slide.video)}"` : slide.before ? ` data-before="${esc(slide.before)}" data-after="${esc(slide.after)}"` : ` data-full="${esc(slide.full || slide.src)}"`}${hidden ? ' tabindex="-1"' : ''}><span class="work-marquee-view-label">${slide.video ? '<span class="work-marquee-play" aria-hidden="true"></span>' + esc(T.playVideoLabel) : esc(T.viewProjectLabel)} <span aria-hidden="true">${slide.video ? '' : '↗'}</span></span><span class="sr-only">: ${esc(slide.title)}</span></button>`}<figcaption>${esc(slide.title)}</figcaption></figure>`;
  const duration = Math.max(40, slides.length * 6);
  return `<div class="work-marquee" aria-label="${esc(service.name)} work"><div class="work-marquee-track" style="--marquee-duration:${duration}s">${slides.map(slide => item(slide, false)).join('')}${slides.map(slide => item(slide, true)).join('')}</div></div>`;
}
function serviceStory(service, project) {
  const cases = service.cases || [];
  const caseText = cases.length ? `<div class="story-cases">${cases.map(item => `<article class="story-case"><span class="story-case-client">${esc(item.client)}</span><h4>${esc(item.title)}</h4><p>${esc(item.summary)}</p><ul>${item.points.map(point => `<li>${esc(point)}</li>`).join('')}</ul></article>`).join('')}</div>` : '';
  return `${serviceMarquee(service, project)}<div class="service-story"><div class="service-story-main"><h3>${esc(project.title)}</h3><p class="service-story-lead">${esc(project.description)}</p><p>${esc(project.caption)}</p></div><div class="service-story-side"><p>${esc(project.overview || (Array.isArray(service.overview) ? service.overview[0] : service.overview) || '')}</p><button class="button button-primary" type="button" data-project-target="detail-${esc(project.id)}" aria-haspopup="dialog" aria-controls="portfolio-detail">${esc(T.storyButton)} <span aria-hidden="true">↗</span><span class="sr-only">: ${esc(project.title)}</span></button></div></div>${caseText}`;
}
function detail(project) {
  return `<template id="detail-${esc(project.id)}">${project.panorama ? '' : art(project.art, project.image, project.imageAlt || project.title + ' — illustrative cover')}${project.panorama ? panorama(project) : ''}<div class="project-detail-copy"><span class="detail-label">${esc(project.service.name)} / ${project.kind === 'original' ? 'Portfolio entry' : 'Concept example'}</span><h2 id="project-detail-title">${esc(project.title)}</h2><p>${esc(project.description)}</p><p class="project-caption">${esc(project.caption)}</p>${project.overview ? `<h3>${esc(project.overviewHeading)}</h3><p>${esc(project.overview)}</p>${project.overviewExtra ? `<p>${esc(project.overviewExtra)}</p>` : ''}` : ''}${project.benefits?.length ? `<h3>${esc(project.benefitsHeading)}</h3><div class="project-benefits">${project.benefits.map(benefit => `<section><h4>${esc(benefit.title)}</h4><p>${esc(benefit.description)}</p></section>`).join('')}</div>` : ''}${serviceDetails(project)}<h3>Explore this capability</h3><ul>${project.service.features.map(feature => `<li>${esc(feature)}</li>`).join('')}</ul><a class="button button-primary" href="${esc(inquiry(project.service))}">Discuss a similar project <span aria-hidden="true">↗</span></a></div></template>`;
}
function gallery(projects) { return `<div class="portfolio-grid" id="portfolio-grid">${projects.map(project => card(project)).join('')}</div><p id="portfolio-empty" class="portfolio-empty" hidden>No entries match this selection. Choose another service or view all work.</p>`; }
function modal(projects) { return `${projects.map(detail).join('')}<dialog id="portfolio-detail" class="project-dialog" aria-labelledby="project-detail-title"><button type="button" class="project-dialog-close" data-close-project aria-label="Close project details">×</button><div id="project-detail-content"></div></dialog>`; }
function page(title, description, main, projects = []) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#0b101a"><title>${esc(title)} | Axis Inventive</title><meta name="description" content="${esc(description)}"><meta property="og:type" content="website"><meta property="og:site_name" content="Axis Inventive"><meta property="og:title" content="${esc(title)} | Axis Inventive"><meta property="og:description" content="${esc(description)}"><meta property="og:image" content="assets/brand/axis-inventive-share-preview.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="Axis Inventive logo"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:image" content="assets/brand/axis-inventive-share-preview.jpg"><link rel="stylesheet" href="style.css"><link rel="stylesheet" href="service-pages.css"><link rel="stylesheet" href="site-polish.css"><link rel="stylesheet" href="theme.css"><link rel="stylesheet" href="agency.css"><link rel="stylesheet" href="portfolio-filters.css"><link rel="stylesheet" href="page-heroes.css"><script src="portfolio-filters.js" defer></script><script src="theme.js"></script><script src="emailjs-config.js" defer></script><script src="emailjs-contact.js" defer></script><script src="app.js" defer></script><script src="mini-tour.js" defer></script><script src="service-pages.js" defer></script><script src="site-polish.js" defer></script><noscript><style>.reveal{opacity:1;transform:none}.portfolio-filters{display:none}</style></noscript><link rel="icon" href="assets/brand/favicon.ico" sizes="48x48"><link rel="icon" type="image/png" href="assets/brand/favicon-512.png" sizes="512x512"><link rel="apple-touch-icon" href="assets/brand/apple-touch-icon.png"></head><body class="service-site"><a class="skip-link" href="#main">Skip to content</a>${header}<main id="main">${main}</main>${modal(projects)}${tail}`;
}

// ---- Privacy Policy and Terms of Service ----
// Plain legal pages; each section is [heading, ...paragraphs]. Update UPDATED when the text changes.
const UPDATED = '26 November 2026';
function legalPage(slug, title, intro, sections) {
  const toc = sections.map(([heading], i) => `<a href="#${slug}-${i + 1}">${esc(heading)}</a>`).join('');
  const body = sections.map(([heading, ...paras], i) => `<section id="${slug}-${i + 1}"><h2><span>${String(i + 1).padStart(2, '0')}</span>${esc(heading)}</h2>${paras.map(p => `<p>${p}</p>`).join('')}</section>`).join('');
  return `<section class="legal-hero"><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">${esc(title)}</span></nav><h1>${esc(title)}</h1><p class="legal-intro">${intro}</p><p class="legal-updated">Last updated: ${UPDATED}</p></div></section><section class="legal-body"><div class="wrap legal-layout"><nav class="legal-toc" aria-label="On this page">${toc}</nav><div class="legal-content">${body}</div></div></section>`;
}
const legalEmail = '<a href="mailto:info@axisinventive.com">info@axisinventive.com</a>';
await writeFile(new URL('privacy.html', root), page('Privacy Policy', 'How Axis Inventive collects, uses and protects the information you share through this website.', legalPage('privacy', 'Privacy Policy',
  'This policy explains what information Axis Inventive (“we”, “us”), a studio based in Karachi, Pakistan, collects through this website, why we collect it, and the choices you have.', [
  ['Information you give us', 'When you send a project inquiry or request a call, we collect the details you enter: your name, email address, company, the service you are interested in, your budget, preferred date, time and time zone, and your message.', 'When you use the Nelon AI assistant, we receive the messages you type so the assistant can answer them.'],
  ['Information collected automatically', 'Our server briefly processes your IP address to protect the forms and assistant from spam and abuse, for example by limiting how many requests can be sent in a short time. We do not use advertising or analytics trackers.'],
  ['How we use your information', 'We use your information to reply to your inquiry, arrange calls, prepare proposals, deliver our services, and keep the website secure. We do not sell your personal information.'],
  ['Services we rely on', 'Form submissions are delivered to our inbox through EmailJS. Messages to the Nelon AI assistant are processed by Google’s Gemini service to generate replies. Testimonial videos are embedded from YouTube in privacy-enhanced mode, and WhatsApp links open WhatsApp. These providers handle data under their own terms and privacy policies.'],
  ['Storage on your device', 'The website stores two small preferences in your browser: your light or dark theme choice, and whether you have already seen the welcome animation in this session. They are not used to track you, and you can clear them at any time in your browser settings.'],
  ['How long we keep it', 'We keep inquiries and call requests for as long as needed to respond and manage any resulting project, and for a reasonable period afterwards for our records, unless you ask us to delete them sooner.'],
  ['Your choices and rights', `You can ask us to access, correct or delete the personal information we hold about you, or to stop contacting you, by emailing ${legalEmail}.`],
  ['Security', 'We use reasonable technical measures to protect your information, but no website or online transmission is completely secure.'],
  ['Changes to this policy', 'We may update this policy from time to time. The “Last updated” date above shows when it last changed.'],
  ['Contact', `Questions about this policy? Email ${legalEmail}.`]
])));
await writeFile(new URL('terms.html', root), page('Terms of Service', 'The terms that apply when you use the Axis Inventive website.', legalPage('terms', 'Terms of Service',
  'These terms apply to your use of the Axis Inventive website. By using the site, you agree to them. Project work is covered by a separate written agreement or proposal.', [
  ['Using this website', 'You may browse the website and use its forms and assistant for genuine inquiries. Please do not misuse the site, send spam, try to disrupt it, or access areas that are not meant to be public.'],
  ['Our work and content', 'All text, images, renders, animations, videos, logos and other content on this website belong to Axis Inventive or its clients and partners. You may not copy, reuse or republish them without our written permission.'],
  ['Project inquiries and quotes', 'Sending an inquiry or booking a call does not create a contract. Scope, pricing, timelines and ownership of deliverables are agreed separately in writing before any project begins.'],
  ['Nelon AI assistant', 'The assistant gives general, automated information about our services. Its answers may be incomplete or inaccurate and are not a quote, offer or professional advice. Please confirm important details with the studio.'],
  ['Links to other services', 'The website links to and embeds third-party services such as WhatsApp and YouTube. We are not responsible for their content or practices.'],
  ['No warranty', 'The website is provided “as is”. We work to keep it accurate and available, but we do not guarantee that it will always be error-free or uninterrupted.'],
  ['Limitation of liability', 'To the extent permitted by law, Axis Inventive is not liable for any indirect or consequential loss arising from your use of this website.'],
  ['Governing law', 'These terms are governed by the laws of Pakistan, and the courts of Karachi have jurisdiction over any dispute about them.'],
  ['Changes to these terms', 'We may update these terms from time to time. The “Last updated” date above shows when they last changed.'],
  ['Contact', `Questions about these terms? Email ${legalEmail}.`]
])));

// ---- "How It Works" step pages (linked from the home page process cards) ----
// Each step: [slug, number, name, image, headline, intro, sections, deliverables]
const PROCESS = [
  ['discover', '01', 'Discover', 'assets/process/01-discover-site-plan.jpg', 'We start by understanding you.',
    'Every project begins with listening. Before we design or build anything, we learn about your business, your audience and what success looks like for you, so the work that follows is aimed at the right goal.', [
    ['Getting to know your business', 'We talk through who you are, what you offer and where the project fits in your plans. A short call or meeting is usually enough to start, and we follow up with questions in writing.'],
    ['Your goals and audience', 'We agree what the project should achieve, for example selling property off-plan, explaining a product, or attracting new clients online, and who it needs to speak to.'],
    ['Reviewing what you already have', 'Drawings, plans, CAD or 3D files, brand guidelines, photos, an existing website, or examples you like. These help us understand the starting point and avoid repeating work.'],
    ['Scope, timeline and budget', 'Together we decide what is included, what is not, and in what order. You receive a written proposal with the scope, timeline and cost before any work begins.']
  ], ['Clear project goals', 'Agreed scope and priorities', 'A written proposal with timeline and cost', 'A list of the files and information we need from you']],
  ['design', '02', 'Design', 'assets/process/02-design-architectural-model.jpg', 'Ideas turned into a clear direction.',
    'With the goals agreed, we turn ideas into something you can see and react to. We explore the look, the structure and the experience early, while changes are quick and easy.', [
    ['Concepts and references', 'We gather visual references, moods and examples, and share first concepts so we agree on a direction before the detailed work starts.'],
    ['Models, layouts and wireframes', 'Depending on the project, this means 3D models and camera views, website page layouts, user flows, or a storyboard for an animation.'],
    ['Look and feel', 'Materials, lighting, colour, type and interface style are refined to match your brand and the audience you want to reach.'],
    ['Review and refine', 'You review each stage and tell us what to change. We refine the design in agreed rounds until you approve the direction.']
  ], ['Approved concept and style direction', 'Models, layouts, wireframes or storyboards', 'Feedback rounds recorded and resolved', 'A design you have signed off before production']],
  ['develop', '03', 'Develop', 'assets/process/03-develop-coding.jpg', 'The approved design, brought to life.',
    'This is where the design becomes the finished thing: renders, animations, virtual tours, real-time experiences, configurators or websites, built carefully and checked as we go.', [
    ['Production', 'Our team builds the final work using the tools that suit the project, from 3D rendering and real-time engines to web development.'],
    ['Progress you can see', 'We share work in progress at agreed points, so there are no surprises and you can give feedback while it is still easy to act on.'],
    ['Quality checks', 'We check the details: accuracy against your drawings or brief, image and motion quality, and for digital products, performance on different devices and screen sizes.'],
    ['Final adjustments', 'We apply your final round of feedback and prepare the work for delivery or launch.']
  ], ['Finished renders, films, tours, apps or websites', 'Work-in-progress previews during production', 'Quality and device testing', 'Files prepared in the formats you need']],
  ['launch-and-grow', '04', 'Launch & Grow', 'assets/process/04-launch-and-grow.jpg', 'Ready for the world, and ready to grow.',
    'Delivery is not the end. We help you launch the work, use it well, and improve it over time so it keeps supporting your sales, marketing and clients.', [
    ['Launch', 'We hand over the final files or publish the experience, for example taking a website live or setting up a virtual tour or configurator on your site.'],
    ['Testing in the real world', 'We check that everything works as expected once it is live, and fix anything that needs attention.'],
    ['Handover and guidance', 'You receive the files and access you need, with guidance on how to use, share and update the work.'],
    ['Ongoing support and growth', 'If you would like, we can stay involved with updates, new content, SEO and digital growth, and new visuals as your project develops.']
  ], ['Final delivery or live launch', 'Post-launch checks and fixes', 'Files, access and handover notes', 'Options for ongoing support and growth']]
];
function processPage([slug, num, name, image, headline, intro, sections, deliverables], index) {
  const prev = PROCESS[(index + PROCESS.length - 1) % PROCESS.length];
  const next = PROCESS[(index + 1) % PROCESS.length];
  const toc = sections.map(([heading], i) => `<a href="#step-${i + 1}">${esc(heading)}</a>`).join('') + `<a href="#step-deliverables">What you receive</a>`;
  const body = sections.map(([heading, text], i) => `<section id="step-${i + 1}"><h2><span>${String(i + 1).padStart(2, '0')}</span>${esc(heading)}</h2><p>${esc(text)}</p></section>`).join('')
    + `<section id="step-deliverables"><h2><span>✓</span>What you receive</h2><ul class="process-deliverables">${deliverables.map(item => `<li>${esc(item)}</li>`).join('')}</ul></section>`;
  const steps = PROCESS.map(([s, n, label]) => `<a href="process-${s}.html"${s === slug ? ' aria-current="page"' : ''}><span>${n}</span>${esc(label)}</a>`).join('');
  return `<section class="legal-hero process-hero"><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="index.html#how-it-works">How It Works</a><span>/</span><span aria-current="page">${esc(name)}</span></nav><p class="process-step-label">Step ${num} of 04</p><h1>${esc(name)}</h1><p class="legal-intro"><strong>${esc(headline)}</strong> ${esc(intro)}</p><nav class="process-steps" aria-label="Process steps">${steps}</nav><figure class="process-cover"><img src="${esc(image)}" alt="${esc(name)} stage of the Axis Inventive process" fetchpriority="high"></figure></div></section>`
    + `<section class="legal-body"><div class="wrap legal-layout"><nav class="legal-toc" aria-label="On this page">${toc}</nav><div class="legal-content">${body}</div></div></section>`
    + `<section class="service-cta"><div class="wrap"><span class="page-kicker">Start with step 01</span><h2>Have a project in mind?</h2><a class="button button-primary" href="contact.html#inquiry">Send an inquiry <span aria-hidden="true">↗</span></a></div></section>`
    + `<nav class="service-pagination wrap" aria-label="More steps"><a href="process-${prev[0]}.html"><span>Previous step</span><strong>${prev[1]} — ${esc(prev[2])}</strong></a><a href="process-${next[0]}.html"><span>Next step</span><strong>${next[1]} — ${esc(next[2])}</strong></a></nav>`;
}
for (const [i, step] of PROCESS.entries()) {
  await writeFile(new URL(`process-${step[0]}.html`, root), page(`${step[2]} — How It Works`, `${step[2]}: step ${step[1]} of the Axis Inventive project process. ${step[4]}`, processPage(step, i)));
}
const published = ['index.html', 'about.html', 'contact.html', 'services.html', 'portfolio.html', 'privacy.html', 'terms.html', ...PROCESS.map(step => `process-${step[0]}.html`)];
for (let index = 0; index < services.length; index++) {
  const service = services[index];
  const projects = allProjects.filter(project => project.service.slug === service.slug);
  const next = services[(index + 1) % services.length];
  const previous = services[(index + services.length - 1) % services.length];
  let main = `<section class="service-hero"><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="services.html">Services</a><span>/</span><span aria-current="page">${esc(service.name)}</span></nav><div class="service-hero-layout"><div class="service-hero-copy"><div class="service-eyebrow"><span>EXPERTISE / ${String(index + 1).padStart(2, '0')}</span><span>AXIS INVENTIVE</span></div><p class="service-name">${esc(service.name)}</p><h1>${esc(service.headline)}</h1><p class="service-description">${esc(service.description)}</p><div class="service-hero-actions">${projects.length ? `<a class="button button-primary" href="#portfolio">${esc(T.heroPortfolioLabel)} <span aria-hidden="true">↓</span></a>` : ''}<a class="text-link" href="${esc(inquiry(service))}">${esc(service.quoteLabel || T.heroQuoteLabel)} ↗</a></div></div><div class="service-hero-art">${art(service.art, service.image || '', service.imageAlt || service.name + ' — illustrative visual')}<span class="hero-art-caption">${esc(service.imageCaption || service.tag + ' / ILLUSTRATIVE VISUAL')}</span></div></div><div class="service-tags">${service.tags.map(tag => `<span>${esc(tag)}</span>`).join('')}</div></div></section>
  <section class="service-capabilities"><div class="wrap capability-layout"><div><span class="page-kicker">${esc(T.capabilitiesKicker)}</span><h2>${head(T.capabilitiesHeading)}</h2></div><div class="capability-list">${service.features.map((feature, i) => `<div><span>0${i + 1}</span><h3>${esc(feature)}</h3></div>`).join('')}</div></div></section>
  ${projects.length ? `<section class="service-portfolio" id="portfolio"><div class="wrap"><div class="portfolio-section-heading"><div><span class="page-kicker">${esc(T.workKicker)}</span><h2>${head(T.workHeading)}</h2></div><a class="button button-primary view-portfolio-button" href="portfolio.html${service.cases?.length ? `?service=${encodeURIComponent(service.slug)}#portfolio-work` : '#portfolio-collection'}">${esc(T.viewPortfolioLabel)} <span aria-hidden="true">↗</span></a></div><p class="portfolio-intro">${esc(T.workIntro)}</p>${projects.map(project => serviceStory(service, project)).join('')}</div></section>` : ''}
  <section class="service-approach"><div class="wrap"><span class="page-kicker">${esc(T.processKicker)}</span><div class="service-process">${service.process.map((step, i) => `<div><span>0${i + 1}</span><h3>${esc(step.title || step)}</h3>${step.description ? `<p>${esc(step.description)}</p>` : ''}</div>`).join('')}</div></div></section>
  <section class="service-cta"><div class="wrap"><span class="page-kicker">${esc(T.ctaKicker)}</span><h2>${head(T.ctaHeading)}</h2><a class="button button-primary" href="${esc(inquiry(service))}">${esc(service.quoteLabel || T.ctaButton)} <span aria-hidden="true">↗</span></a></div></section>
  <nav class="service-pagination wrap" aria-label="More services"><a href="${pagePath(previous)}"><span>${esc(T.previousLabel)}</span><strong>${esc(previous.name)}</strong></a><a href="${pagePath(next)}"><span>${esc(T.nextLabel)}</span><strong>${esc(next.name)}</strong></a></nav>`;
  const design = ['blueprint','immersive','product','cinema','engineering','panorama','growth','spatial','interface','transformation'][index % 10];
  const cover = service.image || projects[0]?.image || 'assets/banners/360-virtual-tours-01.jpg';
  const photo = `<figure class="unique-cover"><img src="${esc(cover)}" alt="${esc(service.imageAlt || projects[0]?.imageAlt || service.name)}" fetchpriority="high"><figcaption>${esc(service.tag)}</figcaption></figure>`;
  const title = `<div class="unique-title"><p class="unique-name">${esc(service.name)}</p><h1>${esc(service.headline)}</h1></div>`;
  const intro = `<div class="unique-intro"><p>${esc(service.description)}</p><div class="service-hero-actions"><a class="button button-primary" href="#portfolio">${esc(T.heroPortfolioLabel)} <span aria-hidden="true">↓</span></a><a class="text-link" href="${esc(inquiry(service))}">${esc(service.quoteLabel || T.heroQuoteLabel)} ↗</a></div></div>`;
  const tags = `<ul class="unique-tags">${service.tags.map(tag=>`<li>${esc(tag)}</li>`).join('')}</ul>`;
  const layouts = {
    blueprint: `<div class="blueprint-heading">${title}${intro}</div>${photo}${tags}`,
    immersive: `<div class="immersive-stage">${photo}<div>${title}${intro}</div></div>${tags}`,
    product: `<div class="product-stage"><div>${title}${intro}</div><div class="product-display">${photo}${tags}</div></div>`,
    cinema: `${title}<div class="cinema-screen">${photo}<div class="cinema-rail" aria-hidden="true"><span>FRAME / AXIS INVENTIVE</span><span>STORY IN MOTION</span></div></div><div class="cinema-summary">${tags}${intro}</div>`,
    engineering: `<div class="engineering-stage"><div>${title}${intro}${tags}</div><div class="engineering-window"><div class="window-label" aria-hidden="true">axis / development</div>${photo}</div></div>`,
    panorama: `<div class="panorama-heading">${title}${intro}</div><div class="panorama-stage">${photo}<span class="panorama-symbol" aria-hidden="true">360°</span></div>${tags}`,
    growth: `<div class="growth-stage">${title}<div class="growth-visual">${photo}${tags}</div>${intro}</div>`,
    spatial: `<div class="spatial-stage"><div class="spatial-portal">${photo}</div><div>${title}${intro}${tags}</div></div>`,
    interface: `<div class="interface-heading">${title}${intro}</div><div class="interface-board">${tags}${photo}</div>`,
    transformation: `${title}<div class="transformation-stage">${service.comparison ? `<figure><img src="${esc(service.comparison.before)}" alt="Before virtual staging"><figcaption>Before</figcaption></figure><figure><img src="${esc(service.comparison.after)}" alt="After virtual staging"><figcaption>After</figcaption></figure>` : photo}</div><div class="transformation-summary">${intro}${tags}</div>`
  };
  const hero = `<section class="service-hero portfolio-hero service-media-hero has-hero-media"><div class="hero-media" aria-hidden="true"><img src="${esc(service.heroImage || cover)}" alt="" fetchpriority="high" decoding="async"></div><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="services.html">Services</a><span>/</span><span aria-current="page">${esc(service.name)}</span></nav><span class="page-kicker portfolio-eyebrow"><span aria-hidden="true"></span> ${esc(service.name.toUpperCase())} / AXIS INVENTIVE</span><h1${service.headline.length > 50 ? ' class="is-long"' : ''}>${esc(service.headline)}</h1><div class="portfolio-hero-bottom"><p>${esc(service.description)}</p><div class="service-hero-actions">${projects.length ? `<a class="portfolio-explore" href="#portfolio">${esc(T.heroPortfolioLabel)} <span aria-hidden="true">↓</span></a>` : ''}<a class="text-link" href="${esc(inquiry(service))}">${esc(service.quoteLabel || T.heroQuoteLabel)} ↗</a></div></div>${tags}</div></section>`;
  void layouts; void photo; void title; void intro;
  main = main.replace(/<section class="service-hero">[\s\S]*?<\/section>/, hero)
    .replace(/class="(service-capabilities|service-portfolio|service-approach|service-cta)"/g, `class="$1 unique-service design-${design}"`);
  // Each discipline has its own reading order while sharing project detail behavior.
  if (['cinema','panorama','transformation'].includes(design)) {
    const capabilities = main.match(/<section class="service-capabilities[\s\S]*?<\/section>/)[0];
    main = main.replace(capabilities, '').replace(/(<section class="service-approach)/, capabilities + '$1');
  }
  await writeFile(new URL(pagePath(service), root), page(service.name, service.description, main, projects));
  published.push(pagePath(service));
}
const bannerSources = new Map(
  [...home.matchAll(/<img class="service-card-image" src="([^"]+)" srcset="([^"]+)"/g)]
    .map(([, image, sources]) => [image, sources])
);
const serviceCards = services.map((service, i) => {
  const image = service.image || service.projects[0]?.image || 'assets/banners/360-virtual-tours-01.jpg';
  const sources = bannerSources.get(image);
  const responsive = sources ? ` srcset="${sources}" sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 900px) 45vw, 400px"` : '';
  return `<article class="discipline-row" id="discipline-${esc(service.slug)}"><a class="discipline-visual" href="${pagePath(service)}" aria-label="Explore ${esc(service.name)}"><img src="${esc(image)}"${responsive} alt="${esc(service.imageAlt || service.projects[0]?.imageAlt || service.name)}" loading="lazy" decoding="async"><span aria-hidden="true">↗</span></a><div class="discipline-copy"><span class="discipline-tag">${esc(service.tag)}</span><h2><a href="${pagePath(service)}">${esc(service.name)}</a></h2><p>${esc(service.description)}</p><ul>${service.features.map(feature=>`<li>${esc(feature)}</li>`).join('')}</ul><a class="discipline-explore" href="${pagePath(service)}">${esc(T.servicesCardLink)} <span aria-hidden="true">↗</span></a></div></article>`;
}).join('');
const servicesMain = `<section class="disciplines-hero has-hero-media"><div class="hero-media" aria-hidden="true"><video data-hero-reel muted loop playsinline preload="none" poster="assets/videos/showreel-poster.webp"></video></div><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">Services</span></nav><div class="disciplines-heading"><h1>${head(T.servicesHeading, 'span')}</h1><div><p>${brText(T.servicesIntro.replaceAll('{count}', ["Zero","One","Two","Three","Four","Five","Six","Seven","Eight","Nine","Ten","Eleven","Twelve","Thirteen","Fourteen","Fifteen"][services.length] || String(services.length)))}</p><a class="discipline-explore" href="#disciplines">${esc(T.servicesJumpLabel)} <span aria-hidden="true">↓</span></a></div></div></div></section><section class="disciplines-jump"><div class="wrap"><nav class="discipline-index" aria-label="Jump to a service">${services.map(service=>`<a href="#discipline-${esc(service.slug)}">${esc(service.name)} <span aria-hidden="true">↗</span></a>`).join('')}</nav></div></section><section class="disciplines-collection" id="disciplines"><div class="wrap"><div class="disciplines-intro"><h2>${head(T.servicesListHeading)}</h2><p>${brText(T.servicesListIntro)}</p></div>${serviceCards}</div></section><section class="disciplines-cta"><div class="wrap"><div><h2>${head(T.servicesCtaHeading)}</h2><p>${brText(T.servicesCtaText)}</p></div><a class="studio-contact-circle" href="contact.html"><span aria-hidden="true">↗</span><span>${esc(T.servicesCtaButton)}</span></a></div></section>`;
await writeFile(new URL('services.html', root), page(`Our ${services.length} Services`, `Explore all ${services.length} Axis Inventive services, with dedicated portfolios, capabilities, and project guidance.`, servicesMain));
const filters = `<div class="portfolio-filters"><div class="filter-rail-head"><span class="filter-rail-label">${esc(T.filterLabel)}</span><div class="filter-rail-arrows"><button type="button" class="filter-rail-arrow" data-filter-scroll="-1" aria-controls="portfolio-filter-rail" aria-label="Show previous services">←</button><button type="button" class="filter-rail-arrow" data-filter-scroll="1" aria-controls="portfolio-filter-rail" aria-label="Show more services">→</button></div></div><div class="portfolio-filter-buttons" id="portfolio-filter-rail" role="group" aria-label="Filter by service"><button type="button" data-gallery-filter="all" aria-pressed="true">${esc(T.filterAll)}</button>${services.filter(service => service.cases?.length).map(service => `<button type="button" data-gallery-filter="${esc(service.slug)}" aria-pressed="false">${esc(service.name)}</button>`).join('')}</div></div>`;
await writeFile(new URL('portfolio.html', root), page('Portfolio', 'Explore Axis Inventive portfolio entries across architectural visualization, realtime experiences, digital products and more.', `<section class="directory-hero portfolio-hero has-hero-media"><div class="hero-media" aria-hidden="true">${T.portfolioHeroImages.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((src, i) => `<img src="${esc(src)}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async">`).join('')}</div><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">Portfolio</span></nav><span class="page-kicker portfolio-eyebrow"><span aria-hidden="true"></span> ${esc(T.portfolioKicker)}</span><h1>${head(T.portfolioHeading)}</h1><div class="portfolio-hero-bottom"><p>${brText(T.portfolioIntro)}</p><a href="#portfolio-collection" class="portfolio-explore">${esc(T.portfolioExploreLabel)} <span aria-hidden="true">↓</span></a></div></div></section><section class="all-portfolio" id="portfolio-collection" aria-label="Portfolio collection"><div class="wrap"><div class="portfolio-collection-heading"><span class="page-kicker">${esc(T.collectionKicker)}</span><p>${esc(T.collectionText)}</p></div><div class="case-heading"><span class="page-kicker">${esc(T.caseKicker)}</span><h2>${head(T.caseHeading)}</h2><p>${brText(T.caseIntro)}</p></div>${filters}${caseStudies(services)}<p id="portfolio-empty" class="portfolio-empty" hidden>${esc(T.caseEmpty)}</p></div></section>`, allProjects));

const aboutMain = `<section class="studio-about-hero"><div class="wrap">
<nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">About Us</span></nav>
<div class="studio-about-heading"><h1>Different minds.<br><span>Shared vision.</span></h1><div><p>Axis Inventive is a visualization and spatial computing studio — uniting architectural CGI, cinematic 3D animation, realtime WebGL experiences, immersive VR, and software engineering under one roof.</p><a class="inline-arrow" href="#studio-story">Inside the studio <span aria-hidden="true">↓</span></a></div></div>
<div class="studio-collage"><figure class="studio-collage-main"><img src="assets/portfolio/admin-building-exterior.jpg" alt="Architectural visualization of the Admin Building" width="2000" height="1167"><figcaption>Spaces imagined. Details made real.</figcaption></figure><div class="studio-collage-side"><figure><img src="assets/about/team-client-meeting.webp" alt="Two team members planning a project together at a laptop" width="382" height="512" loading="lazy"></figure><div class="studio-location"><span>Karachi, Pakistan</span><strong>A local perspective.<br>A worldwide canvas.</strong></div></div></div>
</div></section>
<section class="studio-manifesto" id="studio-story"><div class="wrap studio-split"><div><h2>Imagination needs<br>a dimension.</h2><p class="studio-side-note">The thinking behind the work.</p><img class="studio-story-image" src="assets/showcase/villa-wireframe-exterior.jpg" alt="Concrete villa visualization materializing from an architectural wireframe" width="896" height="1200" loading="lazy" decoding="async"></div><div class="studio-narrative"><p class="studio-lead">We make ideas tangible.</p><p>At Axis Inventive, we bridge the gap between imagination and reality through visual and digital technology. From architectural visualization and 3D configurators to immersive virtual reality and custom software, we build experiences designed to make ideas tangible.</p><p>Our studio was founded on the belief that extraordinary vision deserves extraordinary craft. Every pixel we render, every interaction we engineer, and every spatial experience we create is built with precision and creative ambition.</p><div class="studio-mission-note"><h3>Empowering visionaries.</h3><p>We combine technical precision with creative vision to help brands, developers, and creators showcase their concepts, engage audiences, and elevate their presence across physical and virtual spaces.</p><p>Our work brings together people who think visually, build carefully, and care about the experience at every touchpoint.</p></div></div></div></section>
<section class="studio-principles"><div class="wrap"><div class="studio-section-heading"><h2>The principles<br>behind the pixels.</h2><p>Care in the details.<br>Clarity in the collaboration.</p></div><div class="studio-principle-grid">${[
['Visual precision','Careful lighting, considered materials, and attention to the details that make an image believable.'],
['Realtime innovation','Interactive experiences that help people explore ideas, options, and spaces for themselves.'],
['Engineering excellence','Software built around clear workflows, maintainability, performance, and accessibility.'],
['Spatial thinking','Design that considers depth, scale, movement, and the experience beyond a flat screen.'],
['A culture of craft','Thoughtful refinement throughout the process, from the first concept to the final handoff.'],
['Client partnership','Clear communication, shared direction, and collaboration around the goals of your project.']
].map(([title,copy],i)=>`<article><span class="studio-principle-symbol" aria-hidden="true">${['◈','↗','⌘','↔','✳','↔'][i]}</span><div><h3>${title}</h3><p>${copy}</p></div></article>`).join('')}</div></div></section>
<section class="studio-capabilities"><div class="wrap studio-split"><div class="studio-capabilities-intro"><h2>One studio.<br>Connected<br>by possibility.</h2><p>Explore the disciplines that bring our ideas to life.</p><img src="assets/about/realtime-courtyard-studio.svg" alt="A designer previews brick finishes on a real-time 3D courtyard model" width="1536" height="1024" loading="lazy"></div><nav class="studio-discipline-links" aria-label="Explore our ten disciplines">${services.map(service=>`<a href="${pagePath(service)}"><span>${esc(service.name)}</span><span aria-hidden="true">↗</span></a>`).join('')}</nav></div></section>
<section class="studio-about-cta"><div class="wrap"><p>YOUR IDEA. OUR NEXT CHAPTER.</p><div><h2>Let's make<br>something real.</h2><a class="studio-contact-circle" href="contact.html" aria-label="Start a conversation"><span aria-hidden="true">↗</span><span>Start a conversation</span></a></div></div></section>`;
await writeFile(new URL('about.html', root), page('About Us', 'Meet Axis Inventive, the visualization, spatial computing and digital engineering studio based in Karachi.', aboutMain));
const contactSection = home.match(/<section class="contact section-pad" id="contact">[\s\S]*?<\/section>/)[0]
  .replace('id="contact"','id="inquiry"')
  .replace('class="contact section-pad"', 'class="contact section-pad contact-workspace"')
  .replace(/<div class="contact-heading">[\s\S]*?<\/div>/, '<div class="contact-heading"><h2>Tell us about<br>your next idea.</h2><p>A first sketch, a clear brief, or a question. Start wherever you are.</p></div>')
  .replace('class="contact-form reveal"', 'class="contact-form"')
  .replace('class="contact-direct reveal"', 'class="contact-direct"')
  .replace('<span>05 / GET IN TOUCH</span>','<span>01 / YOUR PROJECT</span>');
const contactMain = `<section class="connect-hero has-hero-media"><div class="hero-media" aria-hidden="true"><img src="assets/heroes/contact.jpg" alt="" fetchpriority="high" decoding="async"></div><div class="wrap"><nav class="breadcrumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><span aria-current="page">Contact Us</span></nav><div class="connect-heading"><h1>Good things start<br>with <span>a hello.</span></h1><p>Tell us about your space, product, or digital idea. Share the direction you have in mind, and we'll explore the next step together.</p></div><div class="connect-routes"><a href="#inquiry"><span aria-hidden="true">↗</span><h2>Have a project?</h2><p>Share your idea, scope, and ambitions.</p><strong>Send an inquiry ↓</strong></a><button type="button" data-book-call><span aria-hidden="true">◎</span><b>Prefer a conversation?</b><small>Let's find the right starting point together.</small><strong>Book an introductory call ↗</strong></button><a href="https://wa.me/923718064140" target="_blank" rel="noopener noreferrer"><span aria-hidden="true">↔</span><h2>A quick question?</h2><p>Connect directly with the studio.</p><strong>Chat on WhatsApp ↗</strong></a></div></div></section>${contactSection}<section class="contact-faq connect-faq"><div class="wrap"><span class="page-kicker">BEFORE WE BEGIN</span><h2>A few useful details.</h2><div class="faq-list"><details><summary>What should I include in my brief?</summary><p>Share your goal, audience, required deliverables, preferred timeline, and any reference material. If the scope is still forming, describe the idea and we can start there.</p></details><details><summary>Can I discuss more than one service?</summary><p>Yes. Choose your main service in the form and mention the other capabilities you need in your message.</p></details><details><summary>How do I get a quote?</summary><p>Send a project inquiry or contact the studio directly. Pricing depends on the scope, complexity, and deliverables and is confirmed by the team.</p></details><details><summary>Can we work together remotely?</summary><p>The studio is based in Karachi and works with clients remotely. Mention your location and any scheduling requirements in your inquiry.</p></details></div></div></section>`;
await writeFile(new URL('contact.html', root), page('Contact Us', 'Start a project with Axis Inventive. Contact the Karachi studio by email, WhatsApp, or project inquiry.', contactMain));

await writeFile(new URL('public-pages.json', root), JSON.stringify(published, null, 2));
console.log(`Created ${published.length - 1} pages: 10 service portfolios, About Us, Contact Us, services directory, portfolio, privacy policy and terms.`);
