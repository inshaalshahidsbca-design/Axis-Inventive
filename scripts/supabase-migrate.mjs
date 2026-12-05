// One-time copy of everything already on this computer into Supabase:
// messages, call requests, subscribers, all admin content and every uploaded file.
// Run after supabase/schema.sql, with SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env:
//   npm run supabase:migrate
// Safe to run more than once: entries and files already in Supabase are skipped.
import { readdir, readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createStore, LEAD_FILES } from '../store.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(resolve(ROOT, '.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const dataDir = resolve(process.env.DATA_DIR || resolve(ROOT, 'data'));
const remote = createStore({ dataDir, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_SERVICE_ROLE_KEY, bucket: process.env.SUPABASE_BUCKET || 'uploads' });
if (!remote.remote) { console.error('Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env first.'); process.exit(1); }
const local = createStore({ dataDir });

if (!await remote.check()) { console.error('Supabase is not ready. Check the URL and key, and run supabase/schema.sql in the SQL editor.'); process.exit(1); }

// 1. Messages, call requests and subscribers.
for (const kind of Object.keys(LEAD_FILES)) {
  const existing = new Set((await remote.listLeads(kind)).map(item => item.reference));
  let copied = 0;
  for (const record of await local.listLeads(kind)) {
    if (!record.reference || existing.has(record.reference)) continue;
    if (await remote.addLead(kind, record)) copied++;
  }
  console.log(`${kind}: ${copied} copied`);
}

// 2. Website content edited in the admin panel.
const readJson = async (file, fallback) => { try { return JSON.parse(await readFile(resolve(ROOT, file), 'utf8')); } catch { return fallback; } };
const config = await readFile(resolve(ROOT, 'emailjs-config.js'), 'utf8').catch(() => '');
const pick = key => (config.match(new RegExp(`${key}:\s*'([^']*)'`)) || [])[1] || '';
const docs = {
  'portfolio-content': await readJson('portfolio-content.json'),
  testimonials: await readJson('testimonials.json', []),
  clients: await readJson('clients.json', null),
  settings: { publicKey: pick('publicKey'), serviceId: pick('serviceId'), templateId: pick('templateId'), bookingTemplateId: pick('bookingTemplateId'), newsletterTemplateId: pick('newsletterTemplateId'), bookingUrl: pick('url'), bookingType: pick('type') || 'schedule' }
};
for (const [name, value] of Object.entries(docs)) if (value) { await remote.saveDoc(name, value); console.log(`content: ${name} saved`); }

// 3. Uploaded files (assets/uploads).
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.mp4': 'video/mp4', '.vtt': 'text/vtt' };
const already = new Set(await remote.listUploads());
let files = [];
try { files = (await readdir(resolve(ROOT, 'assets/uploads'))).filter(name => MIME[extname(name).toLowerCase()]); } catch {}
let uploaded = 0;
for (const name of files) {
  if (already.has(name)) continue;
  try { await remote.putUpload(resolve(ROOT, 'assets/uploads', name), MIME[extname(name).toLowerCase()]); uploaded++; }
  catch (error) { console.error(`upload ${name}: ${error.message}`); }
}
console.log(`uploads: ${uploaded} copied, ${files.length - uploaded} already there or skipped`);
console.log('Done. Restart the website: it now reads and saves everything in Supabase.');
