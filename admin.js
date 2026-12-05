// Studio admin: portfolio projects, client video testimonials and service text.
const $ = (selector, root = document) => root.querySelector(selector);
const el = (tag, props = {}, children = []) => { const node = Object.assign(document.createElement(tag), props); node.append(...children); return node; };
let state = { services: [], testimonials: [], clients: [] };
let leads = { inquiries: [], calls: [], subscribers: [] };
let statusTimer;

function notify(message, error = false) {
  const box = $('#status');
  box.textContent = message; box.className = 'status' + (error ? ' error' : ''); box.hidden = false;
  clearTimeout(statusTimer); statusTimer = setTimeout(() => { box.hidden = true; }, error ? 7000 : 3500);
}
async function api(path, body) {
  const response = await fetch('/api/admin/' + path, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && path !== 'login') { showLogin(); throw new Error('Please sign in again.'); }
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
async function busy(button, task) {
  button.disabled = true;
  try { await task(); } catch (error) { notify(error.message, true); } finally { button.disabled = false; }
}

// Uploads stream the raw file to the server and report progress.
function upload(file, progress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('POST', '/api/admin/upload?name=' + encodeURIComponent(file.name));
    request.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
    if (progress) { progress.hidden = false; request.upload.onprogress = event => { if (event.lengthComputable) progress.firstElementChild.style.width = (event.loaded / event.total * 100) + '%'; }; }
    request.onload = () => {
      if (progress) progress.hidden = true;
      let data = {}; try { data = JSON.parse(request.responseText); } catch {}
      request.status === 200 ? resolve(data.path) : reject(new Error(data.error || 'Upload failed.'));
    };
    request.onerror = () => { if (progress) progress.hidden = true; reject(new Error('Upload failed. Check your connection.')); };
    request.send(file);
  });
}
function showPreview(input) {
  const preview = input.parentElement.querySelector('.preview');
  if (!preview) return;
  preview.hidden = !input.value; if (input.value) preview.src = input.value;
}
// A file input fills the path input that follows it in the same form.
document.addEventListener('change', async event => {
  const picker = event.target.closest('input[type="file"][data-upload]');
  if (!picker || !picker.files[0] || !picker.form) return;
  const target = picker.form.elements[picker.dataset.upload];
  try { target.value = await upload(picker.files[0], picker.parentElement.querySelector('.progress')); showPreview(target); notify('Image uploaded.'); }
  catch (error) { notify(error.message, true); }
  picker.value = '';
});
document.addEventListener('input', event => { if (['image', 'heroImage'].includes(event.target.name)) showPreview(event.target); });

function showLogin() { $('#app-view').hidden = true; $('#login-view').hidden = false; $('#login-form').elements.email.focus(); }
async function load() {
  state = await api('content');
  $('#login-view').hidden = true; $('#app-view').hidden = false;
  renderProjects(); renderTestimonials(); renderServiceOptions(); renderClients(); renderPages();
  await Promise.all([loadLeads(), loadStatus()]);
}
$('#login-form').addEventListener('submit', event => {
  event.preventDefault();
  busy(event.submitter, async () => { await api('login', { email: event.target.elements.email.value, password: event.target.elements.password.value }); event.target.reset(); await load(); });
});
$('#logout').addEventListener('click', async () => { await api('logout', {}).catch(() => {}); showLogin(); });
document.querySelectorAll('[data-tab]').forEach(tab => tab.addEventListener('click', () => {
  document.querySelectorAll('[data-tab]').forEach(other => other.setAttribute('aria-selected', String(other === tab)));
  document.querySelectorAll('[data-panel]').forEach(panel => { panel.hidden = panel.dataset.panel !== tab.dataset.tab; });
}));

/* Projects */
const projectForm = $('#project-form');
function renderProjects() {
  projectForm.elements.service.replaceChildren(...state.services.map(service => el('option', { value: service.slug, textContent: service.name })));
  const list = $('#project-list');
  list.replaceChildren(...state.services.map(service => el('div', { className: 'service-group' }, [
    el('h3', { textContent: `${service.name} (${service.projects.length})` }),
    ...(service.projects.length ? service.projects.map((project, index) => projectRow(service, project, index)) : [el('p', { className: 'muted', textContent: 'No projects yet. The service overview is shown instead.' })])
  ])));
}
function projectRow(service, project, index) {
  const image = project.image ? el('img', { src: project.image, alt: '', loading: 'lazy' }) : el('span', { className: 'thumb-empty' });
  const action = (label, handler, extra = '') => { const button = el('button', { type: 'button', className: 'btn ghost small ' + extra, textContent: label }); button.addEventListener('click', () => busy(button, handler)); return button; };
  const move = direction => async () => { await api('project-move', { id: project.id, direction }); await load(); notify('Order updated.'); };
  const up = action('↑', move('up')); up.disabled = index === 0; up.setAttribute('aria-label', 'Move up');
  const down = action('↓', move('down')); down.disabled = index === service.projects.length - 1; down.setAttribute('aria-label', 'Move down');
  return el('div', { className: 'project-row' }, [image,
    el('div', { className: 'info' }, [el('strong', { textContent: project.title }), el('span', { className: 'meta', textContent: project.kind === 'concept' ? 'Concept example' : 'Portfolio entry' })]),
    up, down,
    action('Edit', async () => openProject(service, project)),
    action('Delete', async () => {
      if (!confirm(`Delete “${project.title}”? This removes it from the website.`)) return;
      await api('project-delete', { id: project.id }); await load(); notify('Project deleted.');
    }, 'danger')
  ]);
}
function benefitRow(benefit = {}) {
  const remove = el('button', { type: 'button', className: 'btn danger small', textContent: 'Remove' });
  const row = el('div', { className: 'benefit' }, [
    el('input', { placeholder: 'Benefit title', value: benefit.title || '', maxLength: 150 }),
    el('textarea', { placeholder: 'Benefit description', value: benefit.description || '', maxLength: 1000, rows: 2 }), remove]);
  remove.addEventListener('click', () => row.remove());
  return row;
}
function openProject(service, project = {}) {
  projectForm.reset();
  $('#project-form-title').textContent = project.id ? 'Edit project' : 'Add project';
  const f = projectForm.elements;
  f.id.value = project.id || ''; f.service.value = service?.slug || state.services[0].slug; f.kind.value = project.kind || 'original';
  for (const key of ['title', 'description', 'image', 'imageAlt', 'caption', 'overviewHeading', 'overview', 'overviewExtra', 'benefitsHeading']) f[key].value = project[key] || '';
  showPreview(f.image);
  $('#benefits').replaceChildren(...(project.benefits || []).map(benefitRow));
  projectForm.hidden = false; projectForm.scrollIntoView({ behavior: 'smooth', block: 'start' }); f.title.focus({ preventScroll: true });
}
$('#new-project').addEventListener('click', () => openProject());
$('#cancel-project').addEventListener('click', () => { projectForm.hidden = true; });
$('#add-benefit').addEventListener('click', () => $('#benefits').append(benefitRow()));
projectForm.addEventListener('submit', event => {
  event.preventDefault();
  const f = projectForm.elements;
  const body = Object.fromEntries(['id', 'service', 'kind', 'title', 'description', 'image', 'imageAlt', 'caption', 'overviewHeading', 'overview', 'overviewExtra', 'benefitsHeading'].map(key => [key, f[key].value]));
  body.benefits = [...$('#benefits').children].map(row => ({ title: row.querySelector('input').value, description: row.querySelector('textarea').value }));
  busy(event.submitter, async () => { await api('project', body); projectForm.hidden = true; await load(); notify('Project saved. The website has been updated.'); });
});

/* Testimonials */
function youtubeId(value) {
  const text = value.trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(text)) return text;
  const match = text.match(/(?:youtu\.be\/|v=|\/embed\/|\/shorts\/|\/live\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : '';
}
function testimonialCard(item = {}) {
  const field = (label, props) => el('label', {}, [label, el('input', props)]);
  const source = el('select', {}, [el('option', { value: 'youtube', textContent: 'YouTube link' }), el('option', { value: 'upload', textContent: 'Upload MP4 video' })]);
  source.value = item.src ? 'upload' : 'youtube';
  const youtube = field('YouTube link', { className: 't-youtube', value: item.youtubeId ? `https://youtu.be/${item.youtubeId}` : '', placeholder: 'https://www.youtube.com/watch?v=…' });
  const progress = el('div', { className: 'progress', hidden: true }, [el('i')]);
  const video = el('input', { type: 'file', accept: 'video/mp4' });
  const src = el('input', { className: 't-src', value: item.src || '', readOnly: true, placeholder: 'Upload a video first' });
  const captionFile = el('input', { type: 'file', accept: '.vtt,text/vtt' });
  const captions = el('input', { className: 't-captions', value: item.captions || '', placeholder: 'Optional' });
  const uploadBox = el('div', { className: 'grid full' }, [
    el('label', {}, ['Video file (MP4, up to 300 MB)', video, progress]), el('label', {}, ['Video path', src]),
    el('label', {}, ['Captions file (optional .vtt)', captionFile]), el('label', {}, ['Captions path', captions])]);
  const preview = el('div', { className: 'full' });
  const remove = el('button', { type: 'button', className: 'btn danger small', textContent: 'Remove' });
  const card = el('div', { className: 'card testimonial' }, [el('div', { className: 'grid' }, [
    field('Client name', { className: 't-name', value: item.name || '', maxLength: 100, required: true }),
    field('Company / role', { className: 't-company', value: item.company || '', maxLength: 150 }),
    el('label', {}, ['Video source', source]), el('span'), youtube, uploadBox, preview,
    el('div', { className: 'full row' }, [remove])])]);
  const sync = () => {
    youtube.hidden = source.value !== 'youtube'; uploadBox.hidden = source.value !== 'upload';
    const id = youtubeId(youtube.querySelector('input').value);
    preview.replaceChildren();
    if (source.value === 'youtube' && id) preview.append(el('img', { src: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, className: 'preview', alt: 'Video thumbnail' }));
    if (source.value === 'upload' && src.value) preview.append(el('video', { src: src.value, controls: true, className: 'preview', preload: 'metadata' }));
  };
  source.addEventListener('change', sync); youtube.addEventListener('input', sync);
  video.addEventListener('change', async () => {
    if (!video.files[0]) return;
    try { src.value = await upload(video.files[0], progress); sync(); notify('Video uploaded. Click “Save testimonials” to publish.'); } catch (error) { notify(error.message, true); }
    video.value = '';
  });
  captionFile.addEventListener('change', async () => {
    if (!captionFile.files[0]) return;
    try { captions.value = await upload(captionFile.files[0]); notify('Captions uploaded.'); } catch (error) { notify(error.message, true); }
    captionFile.value = '';
  });
  remove.addEventListener('click', () => card.remove());
  card.readValue = () => {
    const entry = { name: $('.t-name', card).value, company: $('.t-company', card).value };
    if (source.value === 'youtube') {
      entry.youtubeId = youtubeId($('.t-youtube', card).value);
      if (!entry.youtubeId) throw new Error(`Add a valid YouTube link for ${entry.name || 'each testimonial'}.`);
    } else { entry.src = src.value; entry.captions = captions.value; if (item.start) entry.start = item.start; } // keep an optional start time (seconds) set in testimonials.json
    return entry;
  };
  sync();
  return card;
}
function renderTestimonials() {
  const list = $('#testimonial-list');
  list.replaceChildren(...state.testimonials.map(testimonialCard));
  if (!state.testimonials.length) list.append(el('p', { className: 'muted empty-note', textContent: 'No testimonials yet. The home page shows “Client videos coming soon”.' }));
}
$('#add-testimonial').addEventListener('click', () => { $('.empty-note')?.remove(); const card = testimonialCard(); $('#testimonial-list').append(card); $('.t-name', card).focus(); });
$('#save-testimonials').addEventListener('click', event => busy(event.currentTarget, async () => {
  const items = [...document.querySelectorAll('.testimonial')].map(card => card.readValue());
  const { result } = await api('testimonials', { items });
  state.testimonials = result; renderTestimonials(); notify('Testimonials saved. The home page has been updated.');
}));

/* Services */
const serviceForm = $('#service-form');
function renderServiceOptions() {
  const current = serviceForm.elements.slug.value;
  serviceForm.elements.slug.replaceChildren(...state.services.map(service => el('option', { value: service.slug, textContent: service.name })));
  if (current) serviceForm.elements.slug.value = current;
  fillService();
  if (typeof renderCaseOptions === 'function' && document.getElementById('case-service')) renderCaseOptions();
}
function fillService() {
  const service = state.services.find(item => item.slug === serviceForm.elements.slug.value);
  if (!service) return;
  const f = serviceForm.elements;
  for (const key of ['name', 'headline', 'description', 'tag', 'quoteLabel', 'image', 'imageAlt', 'imageCaption', 'heroImage', 'overviewHeading', 'processKicker', 'processHeading']) f[key].value = service[key] || '';
  f.features.value = (service.features || []).join('\n'); f.tags.value = (service.tags || []).join('\n');
  f.overview.value = (Array.isArray(service.overview) ? service.overview : [service.overview]).filter(Boolean).join('\n\n');
  f.comparisonBefore.value = service.comparison?.before || ''; f.comparisonAfter.value = service.comparison?.after || '';
  for (const key of ['image', 'heroImage', 'comparisonBefore', 'comparisonAfter']) showPreview(f[key]);
  $('#service-process').replaceChildren(...(service.process || []).map(step => stepRow(typeof step === 'string' ? { title: step } : step, 'Step')));
  $('#service-details').replaceChildren(...(service.processDetails || []).map(step => stepRow(step, 'Detail')));
}
// One editable row for a numbered step: title, optional description, move and remove.
function stepRow(step = {}, label = 'Step') {
  const button = (text, title, action) => el('button', { type: 'button', textContent: text, title, ariaLabel: title, onclick: action });
  const row = el('div', { className: 'step-row' });
  row.append(
    el('input', { placeholder: `${label} title`, value: step.title || '', maxLength: 150 }),
    el('textarea', { placeholder: 'Description (optional)', value: step.description || '', maxLength: 1000, rows: 2 }),
    el('div', { className: 'step-actions' }, [
      button('↑', 'Move up', () => row.previousElementSibling?.before(row)),
      button('↓', 'Move down', () => row.nextElementSibling?.after(row)),
      button('×', 'Remove', () => row.remove())
    ]));
  return row;
}
const readSteps = list => [...list.children].map(row => ({ title: row.querySelector('input').value.trim(), description: row.querySelector('textarea').value.trim() })).filter(step => step.title || step.description);
$('#add-process').addEventListener('click', () => { const row = stepRow({}, 'Step'); $('#service-process').append(row); row.querySelector('input').focus(); });
$('#add-detail').addEventListener('click', () => { const row = stepRow({}, 'Detail'); $('#service-details').append(row); row.querySelector('input').focus(); });
serviceForm.elements.slug.addEventListener('change', fillService);
serviceForm.addEventListener('submit', event => {
  event.preventDefault();
  const f = serviceForm.elements;
  const lines = value => value.split('\n').map(line => line.trim()).filter(Boolean);
  const body = Object.fromEntries(['slug', 'name', 'headline', 'description', 'tag', 'quoteLabel', 'image', 'imageAlt', 'imageCaption', 'heroImage', 'overviewHeading', 'processKicker', 'processHeading', 'comparisonBefore', 'comparisonAfter'].map(key => [key, f[key].value]));
  Object.assign(body, {
    features: lines(f.features.value), tags: lines(f.tags.value),
    overview: f.overview.value.split(/\n\s*\n/).map(paragraph => paragraph.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean),
    process: readSteps($('#service-process')), processDetails: readSteps($('#service-details'))
  });
  busy(event.submitter, async () => { await api('service', body); await load(); notify('Service saved. The website has been updated.'); });
});

/* Page text: headings and labels shared by the Services, Portfolio and service pages */
const pagesForm = $('#pages-form');
function renderPages() {
  if (!state.pageText) return;
  pagesForm.replaceChildren(...state.pageText.map(group => el('section', { className: 'card pages-group' }, [
    el('h2', { textContent: group.group }),
    el('div', { className: 'grid' }, group.fields.map(([key, label, original, kind]) => {
      const multi = kind !== 'short';
      const field = el(multi ? 'textarea' : 'input', { name: key, value: state.pages[key] === original ? '' : state.pages[key] || '', placeholder: original, maxLength: { short: 80, heading: 160, text: 400, images: 1200 }[kind] });
      if (multi) field.rows = kind === 'images' ? 4 : 2;
      const hint = kind === 'heading' ? 'New line = line break · _words_ = highlighted' : kind === 'images' ? 'Upload photos in any image field, then paste their paths here' : key === 'servicesIntro' ? '{count} = number of services' : '';
      return el('label', { className: multi ? 'full' : '' }, [document.createTextNode(label), ...(hint ? [el('small', { textContent: hint })] : []), field]);
    }))
  ])));
}
pagesForm.addEventListener('submit', event => {
  event.preventDefault();
  const body = Object.fromEntries([...pagesForm.elements].filter(field => field.name).map(field => [field.name, field.value]));
  busy(event.submitter || $('#save-pages'), async () => { await api('pages', body); await load(); notify('Page text saved. The website has been updated.'); });
});

/* New service and delete service */
const newServiceForm = $('#new-service-form');
const lines = value => value.split('\n').map(line => line.trim()).filter(Boolean);
$('#new-service').addEventListener('click', () => { newServiceForm.reset(); newServiceForm.querySelectorAll('.preview').forEach(p => { p.hidden = true; }); newServiceForm.hidden = false; newServiceForm.elements.name.focus(); });
$('#cancel-service').addEventListener('click', () => { newServiceForm.hidden = true; });
newServiceForm.addEventListener('submit', event => {
  event.preventDefault();
  const f = newServiceForm.elements;
  const body = { name: f.name.value, tag: f.tag.value, headline: f.headline.value, description: f.description.value, image: f.image.value, heroImage: f.heroImage.value, features: lines(f.features.value), tags: lines(f.tags.value), process: lines(f.process.value) };
  busy(event.submitter, async () => {
    const { result } = await api('service-create', body);
    newServiceForm.hidden = true; await load();
    serviceForm.elements.slug.value = result.slug; fillService();
    notify(`“${result.name}” created. Its page is service-${result.slug}.html. Add a portfolio project for it in the Portfolio projects tab.`);
  });
});
$('#delete-service').addEventListener('click', event => busy(event.currentTarget, async () => {
  const service = state.services.find(item => item.slug === serviceForm.elements.slug.value);
  if (!service || !confirm(`Delete the service “${service.name}” and its ${service.projects.length} portfolio project(s)? Its page will be removed from the website.`)) return;
  await api('service-delete', { slug: service.slug }); serviceForm.elements.slug.value = ''; await load(); notify('Service deleted. The website has been updated.');
}));

/* Clients (home page logo strip) */
function clientRow(item = {}) {
  const preview = el('img', { alt: '', src: item.logo || '' }); preview.hidden = !item.logo;
  const name = el('input', { className: 'c-name', value: item.name || '', placeholder: 'Client name', maxLength: 100 });
  const logo = el('input', { className: 'c-logo', value: item.logo || '', placeholder: 'Upload a logo →', readOnly: true });
  const file = el('input', { type: 'file', accept: 'image/png,image/webp,image/jpeg' });
  const remove = el('button', { type: 'button', className: 'btn danger small', textContent: 'Remove' });
  const row = el('div', { className: 'client-row' }, [el('div', {}, [preview]), name, el('div', {}, [file, logo]), remove]);
  file.addEventListener('change', async () => {
    if (!file.files[0]) return;
    try { logo.value = await upload(file.files[0]); preview.src = logo.value; preview.hidden = false; notify('Logo uploaded. Click “Save clients” to publish.'); } catch (error) { notify(error.message, true); }
    file.value = '';
  });
  remove.addEventListener('click', () => row.remove());
  row.readValue = () => ({ name: name.value, logo: logo.value });
  return row;
}
function renderClients() { $('#client-list').replaceChildren(...(state.clients || []).map(clientRow)); }
$('#add-client').addEventListener('click', () => { const row = clientRow(); $('#client-list').append(row); $('.c-name', row).focus(); });
$('#save-clients').addEventListener('click', event => busy(event.currentTarget, async () => {
  const items = [...document.querySelectorAll('.client-row')].map(row => row.readValue());
  const { result } = await api('clients', { items });
  state.clients = result; renderClients(); notify('Clients saved. The home page has been updated.');
}));

/* Contact messages, call requests and newsletter subscribers */
const when = value => { const date = new Date(value); return isNaN(date) ? '' : date.toLocaleString(); };
function leadCard(kind, record) {
  const action = (label, value, extra = '') => { const button = el('button', { type: 'button', className: 'btn ghost small ' + extra, textContent: label }); button.addEventListener('click', () => busy(button, async () => {
    if (value === 'delete' && !confirm('Delete this entry permanently?')) return;
    await api('lead-update', { kind, reference: record.reference, action: value }); await loadLeads();
  })); return button; };
  const fields = kind === 'calls'
    ? [['Date', record.date], ['Time', `${record.time || ''} (${record.timezone || ''})`], ['Message', record.message]]
    : [['Company', record.company], ['Service', record.service], ['Budget', record.budget], ['Message', record.message]];
  const done = record.status === 'done';
  return el('article', { className: 'lead' + (done ? ' done' : '') }, [
    el('div', { className: 'lead-head' }, [el('strong', { textContent: record.name }), el('a', { href: 'mailto:' + record.email, textContent: record.email }), el('span', { className: 'pill', textContent: done ? 'Replied' : 'New' }), el('time', { textContent: when(record.timestamp) })]),
    el('dl', {}, fields.filter(([, value]) => value).flatMap(([label, value]) => [el('dt', { textContent: label }), el('dd', { textContent: value })])),
    el('div', { className: 'row' }, [el('a', { className: 'btn small', href: `mailto:${record.email}?subject=${encodeURIComponent('Re: your message to Axis Inventive')}`, textContent: 'Reply by email' }), action(done ? 'Mark as new' : 'Mark as replied', done ? 'pending' : 'done'), action('Delete', 'delete', 'danger')])
  ]);
}
function renderLeads() {
  const newest = list => [...list].sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
  const empty = text => el('p', { className: 'empty', textContent: text });
  $('#inquiry-list').replaceChildren(...(leads.inquiries.length ? newest(leads.inquiries).map(r => leadCard('inquiries', r)) : [empty('No contact messages yet.')]));
  $('#call-list').replaceChildren(...(leads.calls.length ? newest(leads.calls).map(r => leadCard('calls', r)) : [empty('No call requests yet.')]));
  const subs = newest(leads.subscribers);
  $('#subscriber-list').replaceChildren(subs.length ? el('div', { className: 'table-wrap' }, [el('table', {}, [
    el('thead', {}, [el('tr', {}, ['#', 'Email', 'Signed up', 'Page', ''].map(t => el('th', { textContent: t })))]),
    el('tbody', {}, subs.map((record, index) => { const remove = el('button', { type: 'button', className: 'btn danger small', textContent: 'Remove' });
      remove.addEventListener('click', () => busy(remove, async () => { if (!confirm(`Remove ${record.email} from the newsletter list?`)) return; await api('lead-update', { kind: 'subscribers', reference: record.reference, action: 'delete' }); await loadLeads(); }));
      return el('tr', {}, [el('td', { textContent: String(index + 1) }), el('td', {}, [el('a', { href: 'mailto:' + record.email, textContent: record.email })]), el('td', { textContent: when(record.timestamp) }), el('td', { textContent: record.source || '' }), el('td', {}, [remove])]); }))
  ])]) : empty('No subscribers yet.'));
  const fresh = list => list.filter(record => record.status !== 'done').length;
  $('#stats').replaceChildren(...[[fresh(leads.inquiries), 'New messages'], [fresh(leads.calls), 'New call requests'], [leads.subscribers.length, 'Subscribers'], [state.services.length, 'Services'], [(state.clients || []).length, 'Clients']]
    .map(([n, label]) => el('div', { className: 'stat' }, [el('b', { textContent: String(n) }), el('span', { textContent: label })])));
}
async function loadLeads() { leads = await api('leads'); renderLeads(); renderOverview(); }

/* Overview */
function renderOverview() {
  const hour = new Date().getHours();
  $('#greeting').textContent = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const fresh = leads.inquiries.filter(r => r.status !== 'done').length + leads.calls.filter(r => r.status !== 'done').length;
  $('#count-messages').textContent = fresh ? String(fresh) : '';
  const recent = [...leads.inquiries.map(r => ['inquiries', r]), ...leads.calls.map(r => ['calls', r])]
    .sort((a, b) => String(b[1].timestamp).localeCompare(String(a[1].timestamp))).slice(0, 4);
  $('#recent-list').replaceChildren(...(recent.length ? recent.map(([kind, r]) => leadCard(kind, r)) : [el('p', { className: 'empty', textContent: 'No messages yet. New contact-form messages and call requests will appear here.' })]));
}
document.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => {
  document.querySelector(`[data-tab="${button.dataset.go}"]`).click();
  if (button.dataset.click) document.getElementById(button.dataset.click)?.click();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}));

/* Connections: EmailJS, Google Meet / booking link, data storage, AI assistant */
const ICONS = {
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3z"/></svg>',
  db: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  ai: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m12 2 2.8 7.2L22 12l-7.2 2.8L12 22l-2.8-7.2L2 12l7.2-2.8Z"/></svg>'
};
function connRow(icon, title, detail, on, onText = 'Connected', offText = 'Not connected') {
  const ico = el('span', { className: 'ico' }); ico.innerHTML = ICONS[icon];
  return el('div', { className: 'conn' }, [ico, el('div', {}, [el('b', { textContent: title }), el('small', { textContent: detail })]), el('span', { className: 'badge ' + (on ? 'on' : 'off'), textContent: on ? onText : offText })]);
}
function renderStatus(s) {
  const rows = [
    connRow('db', 'Database (message storage)', s.storage.connected ? 'Messages, call requests and subscribers are saved on the server in the data folder.' : 'The server cannot write to its data folder. Check folder permissions.', s.storage.connected, 'Working', 'Error'),
    connRow('mail', 'EmailJS (email copies of messages)', s.emailjs.connected ? `Service ${s.config.serviceId} · template ${s.config.templateId}${s.emailjs.bookingTemplate ? ' · call template set' : ''}${s.emailjs.newsletterTemplate ? ' · newsletter template set' : ''}` : 'Messages are saved in the admin, but no email copy is sent. Add your EmailJS keys below.', s.emailjs.connected),
    connRow('video', 'Google Meet / call booking', s.booking.connected ? `${s.booking.provider}: ${s.config.bookingUrl}` : 'Visitors can request a call, but no meeting or booking link is shown. Add one below.', s.booking.connected),
    connRow('ai', 'Nelon AI chat assistant', s.ai.connected ? 'Gemini API key is set on the server.' : 'Set GEMINI_API_KEY in the .env file on the server, then restart it.', s.ai.connected)
  ];
  $('#connection-cards').replaceChildren(...rows);
  $('#connection-summary').replaceChildren(...rows.map(row => row.cloneNode(true)));
  const missing = [s.storage.connected, s.emailjs.connected, s.booking.connected, s.ai.connected].filter(on => !on).length;
  $('#count-connections').textContent = missing ? String(missing) : '';
  const f = $('#settings-form').elements;
  for (const key of ['publicKey', 'serviceId', 'templateId', 'bookingTemplateId', 'newsletterTemplateId', 'bookingUrl']) if (document.activeElement !== f[key]) f[key].value = s.config[key] || '';
  f.bookingType.value = s.config.bookingType || 'schedule';
}
async function loadStatus() { renderStatus(await api('status')); }
$('#refresh-status').addEventListener('click', event => busy(event.currentTarget, async () => { await loadStatus(); notify('Status checked.'); }));
$('#settings-form').addEventListener('submit', event => {
  event.preventDefault();
  const f = event.currentTarget.elements;
  const body = Object.fromEntries(['publicKey', 'serviceId', 'templateId', 'bookingTemplateId', 'newsletterTemplateId', 'bookingUrl', 'bookingType'].map(key => [key, f[key].value.trim()]));
  if (body.bookingUrl && !/^https:\/\//i.test(body.bookingUrl)) return notify('The link must start with https://', true);
  busy(event.submitter, async () => { renderStatus((await api('settings', body)).result); notify('Connections saved. The website uses them right away.'); });
});
document.querySelectorAll('[data-reload-leads]').forEach(button => button.addEventListener('click', () => busy(button, async () => { await loadLeads(); notify('Up to date.'); })));
document.querySelectorAll('[data-export]').forEach(button => button.addEventListener('click', () => {
  const rows = leads[button.dataset.export];
  if (!rows.length) return notify('Nothing to download yet.', true);
  const keys = [...new Set(rows.flatMap(Object.keys))];
  const cell = value => { let text = String(value ?? ''); if (/^[=+\-@]/.test(text)) text = "'" + text; return '"' + text.replaceAll('"', '""') + '"'; };
  const csv = [keys.join(','), ...rows.map(row => keys.map(key => cell(row[key])).join(','))].join('\r\n');
  const link = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })), download: `axis-${button.dataset.export}-${new Date().toISOString().slice(0, 10)}.csv` });
  link.click(); setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}));

load().catch(error => { if (/sign in|turned off/i.test(error.message)) { showLogin(); if (/turned off/i.test(error.message)) notify(error.message, true); } else notify(error.message, true); });

/* Case studies: slider images/videos + "how we helped" text, per service */
const caseService = $('#case-service');
function renderCaseOptions() {
  const current = caseService.value;
  caseService.replaceChildren(...state.services.map(service => el('option', { value: service.slug, textContent: `${service.name} (${(service.cases || []).length})` })));
  if (current && state.services.some(service => service.slug === current)) caseService.value = current;
  const total = state.services.reduce((sum, service) => sum + (service.cases || []).length, 0);
  $('#count-cases').textContent = total || '';
  renderCases();
}
function slideRow(slide = { type: 'image' }) {
  const type = el('select', {}, [el('option', { value: 'image', textContent: 'Image' }), el('option', { value: 'pair', textContent: 'Before / after' }), el('option', { value: 'video', textContent: 'YouTube video' })]);
  type.value = slide.video ? 'video' : slide.before ? 'pair' : (slide.type || 'image');
  const thumb = el('img', { className: 'thumb', alt: '' });
  const pathInput = (value, placeholder) => el('input', { value: value || '', placeholder, readOnly: true });
  const imagePath = pathInput(slide.image, 'Upload a picture →');
  const beforePath = pathInput(slide.before, 'Upload “before” →');
  const afterPath = pathInput(slide.after, 'Upload “after” →');
  const progress = el('div', { className: 'progress', hidden: true }, [el('i')]);
  const picker = target => {
    const file = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    file.addEventListener('change', async () => {
      if (!file.files[0]) return;
      try { target.value = await upload(file.files[0], progress); sync(); notify('Picture uploaded. Click “Save case studies” to publish.'); } catch (error) { notify(error.message, true); }
      file.value = '';
    });
    return file;
  };
  const video = el('input', { value: slide.video ? `https://youtu.be/${slide.video}` : '', placeholder: 'https://www.youtube.com/watch?v=…' });
  const alt = el('input', { value: slide.alt || '', maxLength: 160, placeholder: 'Describe the picture (for accessibility)' });
  const imageBox = el('div', { className: 'slide-fields' }, [el('label', {}, ['Picture', picker(imagePath), imagePath]), el('label', {}, ['Description', alt])]);
  const pairAlt = el('input', { value: slide.alt || '', maxLength: 160, placeholder: 'e.g. Living room' });
  const pairBox = el('div', { className: 'slide-fields' }, [el('label', {}, ['Before', picker(beforePath), beforePath]), el('label', {}, ['After', picker(afterPath), afterPath]), el('label', {}, ['Room / label', pairAlt])]);
  const videoBox = el('div', { className: 'slide-fields' }, [el('label', {}, ['YouTube link', video])]);
  const up = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↑', title: 'Move up' });
  const down = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↓', title: 'Move down' });
  const remove = el('button', { type: 'button', className: 'btn danger small icon-btn', textContent: '×', title: 'Remove' });
  const row = el('div', { className: 'slide-row' }, [thumb, type, el('span'), el('div', { className: 'slide-actions' }, [up, down, remove]), el('div', { className: 'slide-body' }, [imageBox, pairBox, videoBox, progress])]);
  function sync() {
    imageBox.hidden = type.value !== 'image'; pairBox.hidden = type.value !== 'pair'; videoBox.hidden = type.value !== 'video';
    const id = youtubeId(video.value);
    const src = type.value === 'video' ? (id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : '') : type.value === 'pair' ? (afterPath.value || beforePath.value) : imagePath.value;
    thumb.hidden = !src; if (src) thumb.src = src;
  }
  type.addEventListener('change', sync); video.addEventListener('input', sync);
  up.addEventListener('click', () => row.previousElementSibling?.before(row));
  down.addEventListener('click', () => row.nextElementSibling?.after(row));
  remove.addEventListener('click', () => row.remove());
  row.readValue = () => type.value === 'video' ? { type: 'video', video: youtubeId(video.value) }
    : type.value === 'pair' ? { type: 'pair', before: beforePath.value, after: afterPath.value, alt: pairAlt.value } : { type: 'image', image: imagePath.value, alt: alt.value };
  sync();
  return row;
}
function caseCard(item = {}) {
  const input = (value, props = {}) => el('input', { value: value || '', ...props });
  const title = input(item.title, { maxLength: 120, required: true, placeholder: 'e.g. MedHuts website' });
  const client = input(item.client, { maxLength: 100, placeholder: 'e.g. Medical billing services' });
  const summary = el('textarea', { value: item.summary || '', maxLength: 900, placeholder: 'What did the business need, and how did we help?' });
  const points = el('textarea', { value: (item.points || []).join('\n') });
  points.dataset.lines = 'Add something you delivered, e.g. Booking form on every page'; points.dataset.max = '8';
  const link = input(item.link, { type: 'url', maxLength: 300, placeholder: 'https://… (optional)' });
  const linkLabel = el('select', {}, ['Visit website', 'Open configurator', 'Open 360° tour', 'Open app', 'View project'].map(label => el('option', { value: label, textContent: label })));
  linkLabel.value = item.linkLabel || 'Visit website';
  const slides = el('div', { className: 'slide-list' }, (item.slides || []).map(slideRow));
  const addSlide = el('button', { type: 'button', className: 'btn ghost small', textContent: '+ Add picture or video' });
  const heading = el('h2', { textContent: item.title || 'New case study' });
  const up = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↑', title: 'Move case study up' });
  const down = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↓', title: 'Move case study down' });
  const remove = el('button', { type: 'button', className: 'btn danger small', textContent: 'Remove case study' });
  const label = (text, node, extra = {}) => el('label', extra, [text, node]);
  const card = el('div', { className: 'card case-card' }, [
    el('div', { className: 'case-card-head' }, [heading, el('div', { className: 'row' }, [up, down, remove])]),
    el('div', { className: 'grid' }, [
      label('Project title', title), label('Client / type of business', client),
      label('How we helped', summary, { className: 'full' }), label('What we delivered', points, { className: 'full' }),
      label('Live link (optional)', link), label('Button text', linkLabel),
      el('div', { className: 'full' }, [el('strong', { textContent: 'Pictures & videos in the slider' }), slides, el('div', { className: 'row', style: 'margin-top:10px' }, [addSlide])])
    ])]);
  title.addEventListener('input', () => { heading.textContent = title.value || 'New case study'; });
  addSlide.addEventListener('click', () => slides.append(slideRow()));
  up.addEventListener('click', () => card.previousElementSibling?.before(card));
  down.addEventListener('click', () => card.nextElementSibling?.after(card));
  remove.addEventListener('click', () => { if (confirm(`Remove “${title.value || 'this case study'}”? It disappears from the website when you click Save.`)) card.remove(); });
  card.peek = () => ({ title: title.value, client: client.value, summary: summary.value, points: points.value.split('\n').map(line => line.trim()).filter(Boolean), link: link.value.trim(), linkLabel: linkLabel.value, thumbs: [...slides.querySelectorAll('img.thumb')].filter(img => !img.hidden && img.getAttribute('src')).map(img => img.src), count: slides.children.length });
  card.readValue = () => {
    const rows = [...slides.children].map(row => row.readValue());
    if (!title.value.trim()) throw new Error('Every case study needs a title.');
    if (!summary.value.trim()) throw new Error(`Write “How we helped” for ${title.value}.`);
    if (!rows.length) throw new Error(`Add at least one picture or video to ${title.value}.`);
    if (rows.some(row => row.type === 'video' && !row.video)) throw new Error(`Check the YouTube link in ${title.value}.`);
    if (rows.some(row => (row.type === 'image' && !row.image) || (row.type === 'pair' && (!row.before || !row.after)))) throw new Error(`Upload every picture in ${title.value}, or remove the empty rows.`);
    return { title: title.value, client: client.value, summary: summary.value, points: points.value.split('\n').map(line => line.trim()).filter(Boolean), link: link.value.trim(), linkLabel: link.value.trim() ? linkLabel.value : '', slides: rows };
  };
  return card;
}
/* Case studies list + full-page editor */
const caseService_ = () => state.services.find(item => item.slug === caseService.value) || state.services[0];
const slideThumb = slide => slide.video ? `https://i.ytimg.com/vi/${slide.video}/mqdefault.jpg` : slide.after || slide.image || '';
const toPayload = item => ({ ...item, slides: (item.slides || []).map(slide => slide.video ? { type: 'video', video: slide.video } : slide.before ? { type: 'pair', before: slide.before, after: slide.after, alt: slide.alt } : { type: 'image', image: slide.image, alt: slide.alt }) });
async function saveCaseList(list, message) {
  const service = caseService_();
  const { result } = await api('cases', { slug: service.slug, cases: list.map(toPayload) });
  service.cases = result; renderCaseOptions(); notify(message);
}
function renderCases() {
  const service = caseService_();
  if (!service) return;
  $('#case-preview').href = 'service-' + service.slug + '.html#portfolio';
  const cases = service.cases || [];
  const list = $('#case-list');
  list.replaceChildren(...cases.map((item, index) => {
    const thumb = slideThumb(item.slides?.[0] || {});
    const media = (item.slides || []).length;
    const edit = el('button', { type: 'button', className: 'btn small', textContent: 'Edit' });
    const up = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↑', title: 'Move up', disabled: index === 0 });
    const down = el('button', { type: 'button', className: 'btn ghost small icon-btn', textContent: '↓', title: 'Move down', disabled: index === cases.length - 1 });
    const remove = el('button', { type: 'button', className: 'btn danger small icon-btn', textContent: '×', title: 'Delete' });
    const row = el('div', { className: 'case-row' }, [
      el('span', { className: 'case-row-num', textContent: String(index + 1) }),
      thumb ? el('img', { src: thumb, alt: '', loading: 'lazy' }) : el('span', { className: 'thumb-empty' }),
      el('div', { className: 'case-row-info' }, [el('strong', { textContent: item.title }), el('span', { textContent: [item.client, `${media} ${media === 1 ? 'item' : 'items'} in slider`, item.link ? item.linkLabel || 'Live link' : ''].filter(Boolean).join(' · ') })]),
      el('div', { className: 'case-row-actions' }, [up, down, edit, remove])]);
    const move = offset => busy(row.querySelector('.btn'), async () => { const next = [...cases]; const [moved] = next.splice(index, 1); next.splice(index + offset, 0, moved); await saveCaseList(next, 'Order saved. The website has been updated.'); });
    up.addEventListener('click', () => move(-1));
    down.addEventListener('click', () => move(1));
    edit.addEventListener('click', () => openCaseEditor(index));
    row.querySelector('.case-row-info').addEventListener('click', () => openCaseEditor(index));
    remove.addEventListener('click', () => {
      if (!confirm(`Delete “${item.title}”? It will be removed from the website straight away.`)) return;
      busy(remove, () => saveCaseList(cases.filter((_, i) => i !== index), 'Case study deleted. The website has been updated.'));
    });
    return row;
  }));
  if (!cases.length) list.append(el('div', { className: 'case-empty-state' }, [el('strong', { textContent: 'No case studies yet' }), el('p', { className: 'muted', textContent: 'Until you add one, this service page shows its banner photos in the slider.' }), el('button', { type: 'button', className: 'btn', textContent: '+ Add the first case study', onclick: () => openCaseEditor(-1) })]));
}
caseService.addEventListener('change', renderCases);

const caseEditor = $('#case-editor');
let editorCard, editorIndex = -1, editorDirty = false;
function renderCasePreview() {
  const data = editorCard.peek();
  const preview = $('#case-preview-card');
  const main = data.thumbs[0];
  preview.replaceChildren(
    el('div', { className: 'pv-media' }, main ? [el('img', { src: main, alt: '' }), data.count > 1 ? el('span', { className: 'pv-count', textContent: `${data.count} items` }) : ''] : [el('span', { className: 'pv-empty', textContent: 'Add a picture to see it here' })]),
    el('div', { className: 'pv-thumbs' }, data.thumbs.slice(1, 6).map(src => el('img', { src, alt: '' }))),
    el('div', { className: 'pv-body' }, [
      el('div', { className: 'pv-tags' }, [el('span', { textContent: caseService_().name }), data.client ? el('span', { textContent: data.client }) : '']),
      el('h3', { textContent: data.title || 'Project title' }),
      el('p', { className: 'pv-label', textContent: 'How we helped' }),
      el('p', { textContent: data.summary || 'Describe what the business needed and how you helped.' }),
      data.points.length ? el('ul', {}, data.points.map(point => el('li', { textContent: point }))) : '',
      data.link ? el('span', { className: 'pv-button', textContent: data.linkLabel + ' ↗' }) : ''
    ]));
}
function openCaseEditor(index) {
  const service = caseService_();
  editorIndex = index;
  const item = index >= 0 ? service.cases[index] : { slides: [{ type: 'image' }] };
  editorCard = caseCard(item);
  $('#case-editor-form').replaceChildren(editorCard);
  $('#case-editor-title').textContent = index >= 0 ? 'Edit case study' : 'New case study';
  $('#case-editor-service').textContent = service.name;
  editorDirty = false;
  caseEditor.hidden = false;
  document.documentElement.classList.add('editor-open');
  caseEditor.scrollTop = 0;
  renderCasePreview();
  setTimeout(() => editorCard.querySelector('input')?.focus(), 50);
}
function closeCaseEditor(force = false) {
  if (!force && editorDirty && !confirm('You have unsaved changes. Leave without saving?')) return;
  caseEditor.hidden = true;
  document.documentElement.classList.remove('editor-open');
  editorDirty = false;
}
caseEditor.addEventListener('input', () => { editorDirty = true; renderCasePreview(); });
caseEditor.addEventListener('change', () => { editorDirty = true; renderCasePreview(); });
caseEditor.addEventListener('click', event => { if (event.target.closest('.slide-row, .line-editor, .row')) setTimeout(renderCasePreview, 30); });
new MutationObserver(() => editorCard && renderCasePreview()).observe($('#case-editor-form'), { subtree: true, attributes: true, attributeFilter: ['src'] });
$('#case-editor-back').addEventListener('click', () => closeCaseEditor());
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !caseEditor.hidden && !document.querySelector('dialog[open]')) closeCaseEditor(); });
$('#case-editor-save').addEventListener('click', event => busy(event.currentTarget, async () => {
  const value = editorCard.readValue();
  const list = [...(caseService_().cases || [])];
  if (editorIndex >= 0) list[editorIndex] = value; else list.push(value);
  await saveCaseList(list, editorIndex >= 0 ? 'Case study saved. The website has been updated.' : 'Case study created. The website has been updated.');
  closeCaseEditor(true);
}));
$('#add-case').addEventListener('click', () => openCaseEditor(-1));
