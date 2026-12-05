// Where the website keeps its data.
//  - With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in .env: everything is stored in Supabase
//    (contact messages, call requests, subscribers, all admin content, uploaded files).
//  - Without them: the same data is kept in files on the server (data/*.jsonl, *.json, assets/uploads).
// Uses Supabase's REST APIs with fetch, so no extra packages are needed.
import { randomBytes } from 'node:crypto';
import { readFile, writeFile, appendFile, rename, stat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { resolve, basename } from 'node:path';

export const LEAD_FILES = { inquiries: 'inquiries.jsonl', calls: 'call-requests.jsonl', subscribers: 'subscribers.jsonl' };
const PAGE = 1000;

export function createStore({ dataDir, url = '', key = '', bucket = 'uploads', fetchImpl = fetch } = {}) {
  url = String(url || '').trim().replace(/\/+$/, '');
  key = String(key || '').trim();
  const remote = Boolean(url && key);
  if (remote && !/^https:\/\/[a-z0-9.-]+$/i.test(url)) throw new Error('SUPABASE_URL must look like https://your-project.supabase.co');
  let queue = Promise.resolve();
  const serialize = task => { const run = queue.then(task); queue = run.catch(() => {}); return run; };
  const problem = (message, cause) => Object.assign(new Error(message), { status: 502, cause });

  /* ---------- Supabase helpers ---------- */
  async function call(path, { method = 'GET', headers = {}, body, raw = false } = {}) {
    let response;
    try {
      response = await fetchImpl(`${url}${path}`, {
        method, body,
        headers: { apikey: key, Authorization: `Bearer ${key}`, ...(body && !raw ? { 'Content-Type': 'application/json' } : {}), ...headers },
        ...(raw && body && typeof body.pipe === 'function' ? { duplex: 'half' } : {}),
        signal: AbortSignal.timeout(raw ? 15 * 60 * 1000 : 20000)
      });
    } catch (error) { throw problem('Supabase could not be reached. Check your internet connection and SUPABASE_URL.', error); }
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      console.error(`Supabase ${method} ${path.split('?')[0]} failed: ${response.status} ${detail.slice(0, 300)}`);
      if (response.status === 413) throw Object.assign(new Error('This file is larger than your Supabase storage allows (50 MB on the free plan). Use a YouTube link or a smaller file.'), { status: 413 });
      if (response.status === 401 || response.status === 403) throw problem('Supabase refused the key. Check SUPABASE_SERVICE_ROLE_KEY in .env.');
      if (response.status === 404 && /relation|table|schema cache/i.test(detail)) throw problem('The Supabase tables are missing. Run supabase/schema.sql in the Supabase SQL editor.');
      throw problem(`Supabase returned an error (${response.status}). Please try again.`);
    }
    return response;
  }
  const rest = (path, options = {}) => call(`/rest/v1/${path}`, options);
  const json = async (path, options) => { const response = await rest(path, options); const text = await response.text(); return text ? JSON.parse(text) : null; };

  /* ---------- File helpers ---------- */
  const leadFile = kind => resolve(dataDir, LEAD_FILES[kind]);
  async function readLines(kind) {
    try { return (await readFile(leadFile(kind), 'utf8')).split('\n').filter(Boolean).map(line => { try { return JSON.parse(line); } catch { return null; } }).filter(Boolean); }
    catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  }
  async function writeLines(kind, records) {
    const file = leadFile(kind);
    const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
    await writeFile(temp, records.map(record => JSON.stringify(record) + '\n').join(''), { mode: 0o600 });
    await rename(temp, file);
  }

  const toRow = (kind, record) => ({ kind, reference: record.reference, email: record.email || null, status: record.status || null, data: record, created_at: record.timestamp || new Date().toISOString() });
  const fromRow = row => ({ ...row.data, status: row.status ?? row.data?.status });

  return {
    remote,
    label: remote ? 'Supabase (database + file storage)' : 'Server files (JSON lines)',
    location: remote ? new URL(url).host : dataDir,
    publicUploadUrl: name => `${url}/storage/v1/object/public/${bucket}/${encodeURIComponent(name)}`,

    /** Is Supabase (or the data folder) reachable and set up? */
    async check() {
      if (!remote) return true;
      try { await rest('site_content?select=key&limit=1'); await call(`/storage/v1/bucket/${bucket}`); return true; }
      catch { return false; }
    },

    /** Save a contact message, call request or subscriber. Subscribers are unique by email. */
    addLead(kind, record) {
      if (!LEAD_FILES[kind]) throw new Error('Unknown lead kind');
      return serialize(async () => {
        if (remote) {
          if (kind === 'subscribers') {
            const found = await json(`leads?kind=eq.subscribers&email=eq.${encodeURIComponent(record.email)}&select=reference&limit=1`);
            if (found?.length) return false;
          }
          await rest('leads', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(toRow(kind, record)) });
          return true;
        }
        if (kind === 'subscribers' && (await readLines(kind)).some(item => item.email === record.email)) return false;
        await appendFile(leadFile(kind), JSON.stringify(record) + '\n', { mode: 0o600 });
        return true;
      });
    },

    async listLeads(kind) {
      if (!LEAD_FILES[kind]) throw new Error('Unknown lead kind');
      if (!remote) return readLines(kind);
      const all = [];
      for (let from = 0; ; from += PAGE) {
        const rows = await json(`leads?kind=eq.${kind}&select=reference,status,data&order=created_at.asc`, { headers: { Range: `${from}-${from + PAGE - 1}`, 'Range-Unit': 'items' } });
        all.push(...rows.map(fromRow));
        if (rows.length < PAGE) return all;
      }
    },

    /** action: 'delete' | 'done' | 'pending'. Returns false when the entry does not exist. */
    changeLead(kind, reference, action) {
      return serialize(async () => {
        if (remote) {
          const filter = `leads?kind=eq.${kind}&reference=eq.${encodeURIComponent(reference)}`;
          const rows = await json(filter, action === 'delete'
            ? { method: 'DELETE', headers: { Prefer: 'return=representation' } }
            : { method: 'PATCH', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ status: action }) });
          return Boolean(rows?.length);
        }
        const records = await readLines(kind);
        const index = records.findIndex(record => record.reference === reference);
        if (index < 0) return false;
        if (action === 'delete') records.splice(index, 1); else records[index].status = action;
        await writeLines(kind, records);
        return true;
      });
    },

    /** Website content (services, case studies, testimonials, clients, settings). */
    async saveDoc(name, value) {
      if (!remote) return;
      await rest('site_content?on_conflict=key', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify([{ key: name, value, updated_at: new Date().toISOString() }]) });
    },
    async loadDocs() {
      if (!remote) return {};
      const rows = await json('site_content?select=key,value');
      return Object.fromEntries(rows.map(row => [row.key, row.value]));
    },

    /** Uploaded images, videos and captions (Supabase Storage bucket "uploads"). */
    async putUpload(path, type) {
      if (!remote) return;
      const file = resolve(path);
      const { size } = await stat(file);
      await call(`/storage/v1/object/${bucket}/${encodeURIComponent(basename(file))}`, {
        method: 'POST', raw: true, body: createReadStream(file),
        headers: { 'Content-Type': type || 'application/octet-stream', 'Content-Length': String(size), 'x-upsert': 'true', 'Cache-Control': 'max-age=31536000' }
      });
    },
    async hasUpload(name) {
      if (!remote) return false;
      try { const response = await fetchImpl(this.publicUploadUrl(name), { method: 'HEAD', signal: AbortSignal.timeout(10000) }); return response.ok; }
      catch { return false; }
    },
    async listUploads() {
      if (!remote) return [];
      const names = [];
      for (let offset = 0; ; offset += PAGE) {
        const rows = await (await call(`/storage/v1/object/list/${bucket}`, { method: 'POST', body: JSON.stringify({ prefix: '', limit: PAGE, offset }) })).json();
        names.push(...rows.filter(row => row.id).map(row => row.name));
        if (rows.length < PAGE) return names;
      }
    }
  };
}
