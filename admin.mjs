// Admin API (/api/admin/*): password login, then edit portfolio projects, services and
// testimonial videos. Saves JSON atomically, rebuilds the pages, and rolls back on failure.
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, rename, unlink, mkdir, stat } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { execFile } from 'node:child_process';
import { resolve, extname } from 'node:path';
import { PAGE_TEXT, PAGE_DEFAULTS, PAGE_LIMITS } from './page-text.mjs';
import { createStore } from './store.mjs';

// Admin API for portfolio projects, service text and video testimonials.
// Disabled unless ADMIN_PASSWORD is set. Sessions live in memory (one Node process).
const SESSION_MS = 12 * 60 * 60 * 1000;
const UPLOAD_LIMIT = 300 * 1024 * 1024;
const UPLOAD_TYPES = { '.jpg': 'image', '.jpeg': 'image', '.png': 'image', '.webp': 'image', '.mp4': 'video', '.vtt': 'captions' };
const UPLOAD_MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt' };
const IMAGE_PATH = /^assets\/[a-zA-Z0-9_./-]+\.(?:jpe?g|png|webp)$/;
const VIDEO_PATH = /^assets\/(?:uploads\/|videos\/)?[a-zA-Z0-9_-]+\.mp4$/;
const CAPTION_PATH = /^assets\/(?:uploads\/|videos\/)?[a-zA-Z0-9_-]+\.vtt$/;
const digest = value => createHash('sha256').update(String(value)).digest();
const slugify = value => String(value).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'project';

export function createAdmin({ root, dataDir, password, email: adminEmail = '', secure, allow, readJson, fail, json, onRebuilt, store = createStore({ dataDir }) }) {
  const contentFile = resolve(root, 'portfolio-content.json');
  const testimonialsFile = resolve(root, 'testimonials.json');
  const clientsFile = resolve(root, 'clients.json');
  const homeFile = resolve(root, 'index.html');
  const LEAD_KINDS = ['inquiries', 'calls', 'subscribers'];
  const escHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
  const sessions = new Map();
  let queue = Promise.resolve();

  const serialize = task => { const run = queue.then(task); queue = run.catch(() => {}); return run; };
  const writeAtomic = async (file, value) => { const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`; await writeFile(temp, JSON.stringify(value, null, 2) + '\n'); await rename(temp, file); };
  const loadContent = async () => JSON.parse(await readFile(contentFile, 'utf8'));
  const loadTestimonials = async () => { try { return JSON.parse(await readFile(testimonialsFile, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return []; throw e; } };
  // A file counts as present if it is on this server, or (with Supabase) in the uploads bucket.
  const exists = async path => {
    try { if ((await stat(resolve(root, path))).isFile()) return true; } catch {}
    return store.remote && path.startsWith('assets/uploads/') ? store.hasUpload(path.slice('assets/uploads/'.length)) : false;
  };
  const rebuild = () => new Promise((done, reject) => execFile(process.execPath, [resolve(root, 'build-pages.mjs')], { cwd: root, timeout: 60000 }, error => error ? reject(error) : done()));

  // Save content, regenerate the static pages, and roll back if generation fails.
  async function publish(content) {
    const previous = await readFile(contentFile, 'utf8');
    await writeAtomic(contentFile, content);
    try { await rebuild(); }
    catch (error) {
      await writeFile(contentFile, previous);
      try { await rebuild(); } catch {}
      console.error('Page rebuild failed:', error.message);
      throw fail(500, 'The pages could not be rebuilt. Your change was not saved.');
    }
    // Keep Supabase in step; if that fails, undo the local change so both stay the same.
    try { await store.saveDoc('portfolio-content', content); }
    catch (error) {
      await writeFile(contentFile, previous);
      try { await rebuild(); } catch {}
      await onRebuilt();
      throw error;
    }
    await onRebuilt();
  }

  function cookies(req) {
    return Object.fromEntries(String(req.headers.cookie || '').split(';').map(part => part.trim().split('=')).filter(pair => pair.length === 2));
  }
  function session(req) {
    const token = cookies(req).axis_admin;
    const expires = token && sessions.get(token);
    if (!expires || expires < Date.now()) { if (token) sessions.delete(token); return null; }
    return token;
  }
  const cookie = (value, maxAge) => `axis_admin=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure ? '; Secure' : ''}`;

  const text = (body, key, maximum, required = false) => {
    const value = typeof body[key] === 'string' ? body[key].trim() : '';
    if (value.length > maximum || (required && !value)) throw fail(400, `Please check the ${key} field.`);
    return value;
  };
  const list = (value, maximum, length) => {
    if (!Array.isArray(value) || value.length > maximum) throw fail(400, 'Please check the list fields.');
    return value.map(item => typeof item === 'string' ? item.trim() : '').filter(Boolean).map(item => { if (item.length > length) throw fail(400, 'A list item is too long.'); return item; });
  };

  async function saveProject(body) {
    const content = await loadContent();
    const service = content.services.find(item => item.slug === body.service);
    if (!service) throw fail(400, 'Please choose a service.');
    const fields = {
      title: text(body, 'title', 120, true),
      kind: body.kind === 'concept' ? 'concept' : 'original',
      description: text(body, 'description', 600, true),
      image: text(body, 'image', 200),
      imageAlt: text(body, 'imageAlt', 300),
      caption: text(body, 'caption', 200),
      overviewHeading: text(body, 'overviewHeading', 200),
      overview: text(body, 'overview', 6000),
      overviewExtra: text(body, 'overviewExtra', 6000),
      benefitsHeading: text(body, 'benefitsHeading', 200)
    };
    if (fields.image && (!IMAGE_PATH.test(fields.image) || fields.image.includes('..') || !await exists(fields.image))) throw fail(400, 'The image path must be an uploaded JPG, PNG or WebP inside assets/.');
    if (!Array.isArray(body.benefits || []) || (body.benefits || []).length > 12) throw fail(400, 'Please use 12 benefits or fewer.');
    const benefits = (body.benefits || []).map(item => ({ title: text(item || {}, 'title', 150), description: text(item || {}, 'description', 1000) })).filter(item => item.title || item.description);

    let existing;
    if (body.id) {
      for (const item of content.services) {
        const index = item.projects.findIndex(project => project.id === body.id);
        if (index >= 0) { existing = item.projects.splice(index, 1)[0]; if (item === service) service.projects.splice(index, 0, null); break; }
      }
      if (!existing) throw fail(404, 'That project no longer exists. Reload the admin page.');
    }
    const ids = new Set(content.services.flatMap(item => item.projects.filter(Boolean).map(project => project.id)));
    let id = existing?.id;
    if (!id) { const base = `${service.slug}-${slugify(fields.title)}`; id = base; for (let n = 2; ids.has(id); n++) id = `${base}-${n}`; }
    const project = { ...existing, id, ...fields, art: existing?.art || service.art, benefits };
    for (const key of ['image', 'imageAlt', 'caption', 'overviewHeading', 'overview', 'overviewExtra', 'benefitsHeading']) if (!project[key]) delete project[key];
    if (!benefits.length) delete project.benefits;
    const placeholder = service.projects.indexOf(null);
    if (placeholder >= 0) service.projects[placeholder] = project; else service.projects.push(project);
    await publish(content);
    return project;
  }

  async function deleteProject(body) {
    const content = await loadContent();
    const service = content.services.find(item => item.projects.some(project => project.id === body.id));
    if (!service) throw fail(404, 'That project no longer exists.');
    service.projects = service.projects.filter(project => project.id !== body.id);
    await publish(content);
  }

  async function moveProject(body) {
    const content = await loadContent();
    const service = content.services.find(item => item.projects.some(project => project.id === body.id));
    if (!service) throw fail(404, 'That project no longer exists.');
    const index = service.projects.findIndex(project => project.id === body.id);
    const target = index + (body.direction === 'up' ? -1 : 1);
    if (target < 0 || target >= service.projects.length) return;
    [service.projects[index], service.projects[target]] = [service.projects[target], service.projects[index]];
    await publish(content);
  }

  // Case studies: the work slider + "how we helped" text on service pages and the Portfolio page.
  async function saveCases(body) {
    const content = await loadContent();
    const service = content.services.find(item => item.slug === body.slug);
    if (!service) throw fail(404, 'Service not found.');
    if (!Array.isArray(body.cases) || body.cases.length > 30) throw fail(400, 'Please keep 30 case studies or fewer per service.');
    const image = async (value, label) => {
      const path = typeof value === 'string' ? value.trim() : '';
      if (!IMAGE_PATH.test(path) || path.includes('..') || !await exists(path)) throw fail(400, `Upload an image for ${label}.`);
      return path;
    };
    const cases = [];
    for (const raw of body.cases) {
      const item = raw && typeof raw === 'object' ? raw : {};
      const entry = { title: text(item, 'title', 120, true), client: text(item, 'client', 100), summary: text(item, 'summary', 900, true), points: list(item.points || [], 8, 200) };
      const name = entry.title;
      const link = text(item, 'link', 300);
      if (link) {
        let url; try { url = new URL(link); } catch { throw fail(400, `Check the link for ${name}.`); }
        if (!/^https?:$/.test(url.protocol)) throw fail(400, `The link for ${name} must start with https://`);
        entry.link = url.href;
        entry.linkLabel = text(item, 'linkLabel', 40) || 'Visit website';
      }
      if (!Array.isArray(item.slides) || !item.slides.length || item.slides.length > 60) throw fail(400, `Add at least one image or video to ${name} (60 at most).`);
      entry.slides = [];
      for (const slide of item.slides) {
        const one = slide && typeof slide === 'object' ? slide : {};
        const alt = typeof one.alt === 'string' ? one.alt.trim().slice(0, 160) : '';
        const type = one.type || (one.video ? 'video' : one.before ? 'pair' : 'image');
        if (type === 'video') {
          const id = typeof one.video === 'string' ? one.video.trim() : '';
          if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) throw fail(400, `Check the YouTube link in ${name}.`);
          entry.slides.push({ video: id });
        } else if (type === 'pair') {
          entry.slides.push({ before: await image(one.before, `the "before" picture in ${name}`), after: await image(one.after, `the "after" picture in ${name}`), alt: alt || name });
        } else {
          entry.slides.push({ image: await image(one.image, `every picture in ${name}`), alt: alt || name });
        }
      }
      cases.push(entry);
    }
    if (cases.length) service.cases = cases; else delete service.cases;
    await publish(content);
    return cases;
  }

  async function saveService(body) {
    const content = await loadContent();
    const service = content.services.find(item => item.slug === body.slug);
    if (!service) throw fail(404, 'Service not found.');
    const image = async (key, label) => {
      const path = text(body, key, 200);
      if (path && (!IMAGE_PATH.test(path) || path.includes('..') || !await exists(path))) throw fail(400, `The ${label} must be an uploaded JPG, PNG or WebP inside assets/.`);
      return path;
    };
    // Steps: [{ title, description }]. A step without a description is kept as plain text.
    const steps = (value, maximum, label) => {
      if (!Array.isArray(value) || value.length > maximum) throw fail(400, `Please use ${maximum} ${label} or fewer.`);
      return value.map(item => ({ title: text(item || {}, 'title', 150), description: text(item || {}, 'description', 1000) }))
        .filter(step => step.title || step.description)
        .map(step => { if (!step.title) throw fail(400, `Each of the ${label} needs a title.`); return step; });
    };
    Object.assign(service, {
      name: text(body, 'name', 80, true),
      headline: text(body, 'headline', 160, true),
      description: text(body, 'description', 600, true),
      tag: text(body, 'tag', 60, true),
      features: list(body.features, 12, 200),
      tags: list(body.tags, 12, 80)
    });
    if (!service.features.length) throw fail(400, 'Add at least one feature.');
    const optional = {
      image: await image('image', 'card banner'),
      imageAlt: text(body, 'imageAlt', 300),
      imageCaption: text(body, 'imageCaption', 200),
      heroImage: await image('heroImage', 'page photo'),
      quoteLabel: text(body, 'quoteLabel', 60),
      overviewHeading: text(body, 'overviewHeading', 200),
      processKicker: text(body, 'processKicker', 80),
      processHeading: text(body, 'processHeading', 200)
    };
    for (const [key, value] of Object.entries(optional)) { if (value) service[key] = value; else delete service[key]; }
    if (body.process !== undefined) {
      const process = steps(body.process, 8, 'process steps');
      if (!process.length) throw fail(400, 'Add at least one step to “How we work together”.');
      service.process = process.map(step => step.description ? step : step.title);
    }
    if (body.overview !== undefined) {
      const paragraphs = list(body.overview, 12, 3000);
      if (paragraphs.length) service.overview = paragraphs.length === 1 ? paragraphs[0] : paragraphs; else delete service.overview;
    }
    if (body.processDetails !== undefined) {
      const details = steps(body.processDetails, 12, 'service details');
      if (details.length) service.processDetails = details; else delete service.processDetails;
    }
    const before = await image('comparisonBefore', '“before” photo'), after = await image('comparisonAfter', '“after” photo');
    if (Boolean(before) !== Boolean(after)) throw fail(400, 'Add both a “before” and an “after” photo, or leave both empty.');
    if (before) service.comparison = { before, after }; else delete service.comparison;
    await publish(content);
  }

  /* Page text: headings and labels on the Services, Portfolio and service pages. */
  async function savePages(body) {
    const content = await loadContent();
    const pages = {};
    for (const [key, limit] of Object.entries(PAGE_LIMITS)) {
      const value = text(body, key, limit).replace(/\r\n/g, '\n');
      if (value && value !== PAGE_DEFAULTS[key]) pages[key] = value;
    }
    if (pages.portfolioHeroImages) {
      const paths = pages.portfolioHeroImages.split('\n').map(line => line.trim()).filter(Boolean);
      if (paths.length > 6) throw fail(400, 'Please use 6 background photos or fewer.');
      for (const path of paths) if (!IMAGE_PATH.test(path) || path.includes('..') || !await exists(path)) throw fail(400, `Background photo not found: ${path}`);
      pages.portfolioHeroImages = paths.join('\n');
    }
    if (Object.keys(pages).length) content.pages = pages; else delete content.pages;
    await publish(content);
    return { ...PAGE_DEFAULTS, ...pages };
  }

  // A new service gets its own page, a card on the Services page and a Portfolio filter.
  async function createService(body) {
    const content = await loadContent();
    const name = text(body, 'name', 80, true);
    const slug = slugify(name);
    if (content.services.some(item => item.slug === slug)) throw fail(400, 'A service with this name already exists.');
    if (content.services.length >= 30) throw fail(400, 'Please keep 30 services or fewer.');
    const service = {
      anchor: `service-${slug}`, name, slug,
      description: text(body, 'description', 600, true),
      features: list(body.features || [], 12, 200),
      tag: text(body, 'tag', 60) || name,
      headline: text(body, 'headline', 160) || name,
      art: content.services[0]?.art || 'motion',
      tags: list(body.tags || [], 12, 80),
      process: list(body.process || [], 8, 200),
      projects: []
    };
    if (!service.features.length) service.features = [service.description.slice(0, 120)];
    if (!service.process.length) service.process = ['Understand your goals', 'Design and build', 'Review and deliver'];
    for (const key of ['image', 'heroImage']) {
      const path = text(body, key, 200);
      if (!path) continue;
      if (!IMAGE_PATH.test(path) || path.includes('..') || !await exists(path)) throw fail(400, 'Images must be uploaded JPG, PNG or WebP files inside assets/.');
      service[key] = path;
    }
    if (service.image) service.imageAlt = `${name} by Axis Inventive`;
    content.services.push(service);
    await publish(content);
    return service;
  }

  async function deleteService(body) {
    const content = await loadContent();
    if (!content.services.some(item => item.slug === body.slug)) throw fail(404, 'Service not found.');
    if (content.services.length <= 1) throw fail(400, 'The website needs at least one service.');
    content.services = content.services.filter(item => item.slug !== body.slug);
    await publish(content);
  }

  /* Clients: the logo strip on the home page ("Our valued clients"). */
  async function loadClients() {
    try { return JSON.parse(await readFile(clientsFile, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      const html = await readFile(homeFile, 'utf8');
      const group = html.match(/<div class="client-marquee-group">([\s\S]*?)<\/div><div class="client-marquee-group"/);
      return group ? [...group[1].matchAll(/<img class="client-logo-image" src="([^"]+)" alt="([^"]*)"/g)].map(match => ({ name: match[2].replaceAll('&amp;', '&'), logo: match[1] })) : [];
    }
  }
  async function saveClients(body) {
    if (!Array.isArray(body.items) || body.items.length > 60) throw fail(400, 'Please keep 60 clients or fewer.');
    const items = [];
    for (const raw of body.items) {
      const item = raw && typeof raw === 'object' ? raw : {};
      const entry = { name: text(item, 'name', 100, true), logo: text(item, 'logo', 200, true) };
      if (!IMAGE_PATH.test(entry.logo) || entry.logo.includes('..') || !await exists(entry.logo)) throw fail(400, `Upload a logo image for ${entry.name}.`);
      items.push(entry);
    }
    await store.saveDoc('clients', items);
    await applyClients(items);
    return items;
  }
  // Write the logo strip into the home page and clients.json.
  async function applyClients(items) {
    const group = (hidden) => `<div class="client-marquee-group"${hidden ? ' aria-hidden="true"' : ''}>${items.map(item => `<div class="client-entry"><img class="client-logo-image" src="${escHtml(item.logo)}" alt="${hidden ? '' : escHtml(item.name)}" loading="eager"></div>`).join('')}</div>`;
    const html = await readFile(homeFile, 'utf8');
    const pattern = /<div class="client-marquee-track">[\s\S]*?<\/div><\/div><\/section>/;
    if (!pattern.test(html)) throw fail(500, 'The client strip could not be found on the home page.');
    const updated = html.replace(pattern, () => `<div class="client-marquee-track">${group(false)}${group(true)}</div></div></section>`);
    await writeAtomic(clientsFile, items);
    const temp = `${homeFile}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(temp, updated); await rename(temp, homeFile);
  }

  /* Contact-form messages, call requests and newsletter subscribers (Supabase, or the private data folder). */
  const readLeads = kind => store.listLeads(kind);
  async function updateLead(body) {
    if (!LEAD_KINDS.includes(body.kind)) throw fail(400, 'Unknown list.');
    if (!['delete', 'done', 'pending'].includes(body.action)) throw fail(400, 'Unknown action.');
    if (typeof body.reference !== 'string' || !body.reference || body.reference.length > 80) throw fail(400, 'Unknown entry.');
    if (!await store.changeLead(body.kind, body.reference, body.action)) throw fail(404, 'That entry no longer exists. Reload the page.');
  }

  async function saveTestimonials(body) {
    if (!Array.isArray(body.items) || body.items.length > 30) throw fail(400, 'Please keep 30 testimonials or fewer.');
    const items = [];
    for (const raw of body.items) {
      const item = raw && typeof raw === 'object' ? raw : {};
      const entry = { name: text(item, 'name', 100, true), company: text(item, 'company', 150) };
      const youtubeId = text(item, 'youtubeId', 11);
      const src = text(item, 'src', 200);
      const captions = text(item, 'captions', 200);
      if (youtubeId) {
        if (!/^[a-zA-Z0-9_-]{11}$/.test(youtubeId)) throw fail(400, `Check the YouTube link for ${entry.name}.`);
        entry.youtubeId = youtubeId;
      } else if (src) {
        if (!VIDEO_PATH.test(src) || !await exists(src)) throw fail(400, `Upload an MP4 video for ${entry.name}.`);
        entry.src = src;
        if (captions) { if (!CAPTION_PATH.test(captions) || !await exists(captions)) throw fail(400, `Check the captions file for ${entry.name}.`); entry.captions = captions; }
        const start = Number(item.start);
        if (Number.isFinite(start) && start > 0 && start <= 3600) entry.start = Math.round(start * 10) / 10; // optional: open the video at this second
      } else throw fail(400, `Add a YouTube link or an MP4 video for ${entry.name}.`);
      items.push(entry);
    }
    await store.saveDoc('testimonials', items);
    await writeAtomic(testimonialsFile, items);
    return items;
  }

  /* Connections: EmailJS keys and the call-booking link live in emailjs-config.js (public values only). */
  const configFile = resolve(root, 'emailjs-config.js');
  async function readConfig() {
    const source = await readFile(configFile, 'utf8').catch(() => '');
    const pick = key => (source.match(new RegExp(`${key}:\\s*'([^']*)'`)) || [])[1] || '';
    return { publicKey: pick('publicKey'), serviceId: pick('serviceId'), templateId: pick('templateId'), bookingTemplateId: pick('bookingTemplateId'), newsletterTemplateId: pick('newsletterTemplateId'), bookingUrl: pick('url'), bookingType: pick('type') || 'schedule' };
  }
  async function status() {
    const config = await readConfig();
    let writable = true;
    if (store.remote) writable = await store.check();
    else try { await mkdir(dataDir, { recursive: true }); const probe = resolve(dataDir, `.probe-${randomBytes(3).toString('hex')}`); await writeFile(probe, ''); await unlink(probe); } catch { writable = false; }
    const meet = /meet\.google\.com/i.test(config.bookingUrl) ? 'Google Meet' : /calendar\.google\.com|calendar\.app\.google/i.test(config.bookingUrl) ? 'Google Calendar booking page' : /zoom\.us/i.test(config.bookingUrl) ? 'Zoom' : /calendly\.com/i.test(config.bookingUrl) ? 'Calendly' : config.bookingUrl ? 'Booking link' : '';
    return {
      config,
      emailjs: { connected: Boolean(config.publicKey && config.serviceId && config.templateId), bookingTemplate: Boolean(config.bookingTemplateId), newsletterTemplate: Boolean(config.newsletterTemplateId) },
      booking: { connected: Boolean(config.bookingUrl), provider: meet },
      storage: { connected: writable, kind: store.label, folder: store.location, supabase: store.remote },
      ai: { connected: Boolean(process.env.GEMINI_API_KEY?.trim()) }
    };
  }
  async function saveSettings(body) {
    const key = name => { const value = text(body, name, 80); if (value && !/^[A-Za-z0-9_-]+$/.test(value)) throw fail(400, `The ${name} can only contain letters, numbers, - and _.`); return value; };
    const values = { publicKey: key('publicKey'), serviceId: key('serviceId'), templateId: key('templateId'), bookingTemplateId: key('bookingTemplateId'), newsletterTemplateId: key('newsletterTemplateId') };
    const bookingUrl = text(body, 'bookingUrl', 300);
    if (bookingUrl) { let parsed; try { parsed = new URL(bookingUrl); } catch { throw fail(400, 'The booking link must be a full https:// address.'); } if (parsed.protocol !== 'https:' || /['\\\s]/.test(bookingUrl)) throw fail(400, 'The booking link must be a full https:// address.'); }
    const bookingType = body.bookingType === 'meeting' ? 'meeting' : 'schedule';
    const settings = { ...values, bookingUrl, bookingType };
    await store.saveDoc('settings', settings);
    await writeConfig(settings);
    return status();
  }
  async function writeConfig({ bookingUrl = '', bookingType = 'schedule', ...values }) {
    const clean = value => String(value || '').replace(/['\\\r\n]/g, '');
    for (const key of ['publicKey', 'serviceId', 'templateId', 'bookingTemplateId', 'newsletterTemplateId']) values[key] = clean(values[key]);
    bookingUrl = clean(bookingUrl); bookingType = bookingType === 'meeting' ? 'meeting' : 'schedule';
    const source = `// Managed from the admin panel (Connections). Public values only: never a private key or password.
// See EMAILJS-SETUP.md for where to find these in your EmailJS dashboard.
window.AXIS_EMAILJS = Object.freeze({
  publicKey: '${values.publicKey}',
  serviceId: '${values.serviceId}',
  templateId: '${values.templateId}', // Contact Us form template.
  bookingTemplateId: '${values.bookingTemplateId}', // Optional separate template for call requests (falls back to the Contact Us template).
  newsletterTemplateId: '${values.newsletterTemplateId}' // Newsletter sign-ups from the footer.
});

// A booking page URL (Google Calendar appointments, Calendly, etc.),
// or a direct Google Meet / Zoom URL. Only HTTPS links are accepted.
window.AXIS_BOOKING = Object.freeze({
  url: '${bookingUrl}',
  type: '${bookingType}' // 'schedule' for booking pages, 'meeting' for direct call links.
});
`;
    const temp = `${configFile}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(temp, source); await rename(temp, configFile);
  }

  async function upload(req, url) {
    const original = String(url.searchParams.get('name') || '');
    const ext = extname(original).toLowerCase();
    if (!UPLOAD_TYPES[ext]) { req.resume(); throw fail(415, 'Upload a JPG, PNG, WebP, MP4 or VTT file.'); }
    if (Number(req.headers['content-length']) > UPLOAD_LIMIT) { req.resume(); throw fail(413, 'Files must be 300 MB or smaller.'); }
    await mkdir(resolve(root, 'assets/uploads'), { recursive: true });
    const name = `${slugify(original.slice(0, -ext.length))}-${randomBytes(3).toString('hex')}${ext === '.jpeg' ? '.jpg' : ext}`;
    const path = `assets/uploads/${name}`;
    const file = resolve(root, path);
    await new Promise((done, reject) => {
      const output = createWriteStream(file, { flags: 'wx' });
      let size = 0;
      const abort = error => { req.unpipe(output); output.destroy(); req.resume(); unlink(file).catch(() => {}); reject(error); };
      req.on('data', chunk => { size += chunk.length; if (size > UPLOAD_LIMIT) abort(fail(413, 'Files must be 300 MB or smaller.')); });
      req.on('error', abort);
      output.on('error', abort);
      output.on('finish', () => size ? done() : abort(fail(400, 'The file is empty.')));
      req.pipe(output);
    });
    // With Supabase, keep a permanent copy in the "uploads" bucket.
    try { await store.putUpload(file, UPLOAD_MIME[ext]); }
    catch (error) { await unlink(file).catch(() => {}); throw error; }
    return { path, kind: UPLOAD_TYPES[ext] };
  }

  // On start-up with Supabase: copy the saved content down to this server and rebuild the pages
  // (hosts often start with a fresh disk). The first time, the current content is copied up instead.
  async function syncFromStore() {
    if (!store.remote) return;
    const docs = await store.loadDocs();
    const local = { 'portfolio-content': await loadContent(), testimonials: await loadTestimonials(), clients: await loadClients(), settings: await readConfig().then(({ bookingUrl, bookingType, ...rest }) => ({ ...rest, bookingUrl, bookingType })) };
    let rebuildNeeded = false;
    for (const [name, value] of Object.entries(local)) {
      if (!(name in docs)) { await store.saveDoc(name, value); console.log(`Supabase: copied ${name} up.`); continue; }
      if (JSON.stringify(docs[name]) === JSON.stringify(value)) continue;
      if (name === 'portfolio-content') { await writeAtomic(contentFile, docs[name]); rebuildNeeded = true; }
      if (name === 'testimonials') await writeAtomic(testimonialsFile, docs[name]);
      if (name === 'clients') await applyClients(docs[name]);
      if (name === 'settings') await writeConfig(docs[name]);
      console.log(`Supabase: loaded ${name}.`);
    }
    if (rebuildNeeded) { await rebuild(); await onRebuilt(); }
  }

  return {
    syncFromStore,
    async handle(req, res, url) {
      const route = url.pathname.slice('/api/admin/'.length);
      if (!password) throw fail(503, 'The admin page is turned off. Set ADMIN_PASSWORD in .env and restart the server.');
      const ip = req.socket.remoteAddress || 'unknown';
      if (route === 'login') {
        if (req.method !== 'POST') throw fail(405, 'Use POST for this request.');
        if (!allow(`${ip}:admin-login`, 8, 15 * 60 * 1000)) { res.setHeader('Retry-After', '900'); throw fail(429, 'Too many attempts. Please wait 15 minutes.'); }
        const body = await readJson(req);
        const emailOk = !adminEmail || (typeof body.email === 'string' && timingSafeEqual(digest(body.email.trim().toLowerCase()), digest(adminEmail.trim().toLowerCase())));
        const passwordOk = typeof body.password === 'string' && timingSafeEqual(digest(body.password), digest(password));
        if (!emailOk || !passwordOk) throw fail(401, adminEmail ? 'Incorrect email or password.' : 'Incorrect password.');
        const token = randomBytes(32).toString('hex');
        for (const [key, expires] of sessions) if (expires < Date.now()) sessions.delete(key);
        sessions.set(token, Date.now() + SESSION_MS);
        res.setHeader('Set-Cookie', cookie(token, SESSION_MS / 1000));
        return json(res, 200, { ok: true });
      }
      const token = session(req);
      if (!token) throw fail(401, 'Please sign in.');
      if (route === 'logout') { sessions.delete(token); res.setHeader('Set-Cookie', cookie('', 0)); return json(res, 200, { ok: true }); }
      if (route === 'content' && req.method === 'GET') {
        const content = await loadContent();
        return json(res, 200, { services: content.services, pages: { ...PAGE_DEFAULTS, ...(content.pages || {}) }, pageText: PAGE_TEXT, testimonials: await loadTestimonials(), clients: await loadClients() });
      }
      if (route === 'status' && req.method === 'GET') return json(res, 200, await status());
      if (route === 'leads' && req.method === 'GET') {
        return json(res, 200, { inquiries: await readLeads('inquiries'), calls: await readLeads('calls'), subscribers: await readLeads('subscribers') });
      }
      if (req.method !== 'POST') throw fail(405, 'Use POST for this request.');
      if (route === 'upload') return json(res, 200, await upload(req, url));
      const body = await readJson(req, 300000);
      const actions = { project: saveProject, 'project-delete': deleteProject, 'project-move': moveProject, service: saveService, cases: saveCases, 'service-create': createService, 'service-delete': deleteService, testimonials: saveTestimonials, clients: saveClients, 'lead-update': updateLead, settings: saveSettings, pages: savePages };
      if (!actions[route]) throw fail(404, 'Not found.');
      const result = await serialize(() => actions[route](body));
      return json(res, 200, { ok: true, result: result ?? null });
    }
  };
}
