// Prints saved inquiries and call requests from the data folder as JSON: node leads.mjs
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('.', import.meta.url));
try { process.loadEnvFile(resolve(root, '.env')); } catch (error) { if (error.code !== 'ENOENT') throw error; }
const directory = process.env.DATA_DIR || resolve(root, 'data');
for (const file of ['inquiries.jsonl', 'call-requests.jsonl']) {
  let text = '';
  try { text = await readFile(resolve(directory, file), 'utf8'); } catch (error) { if (error.code !== 'ENOENT') throw error; }
  console.log(JSON.stringify({ source: file, requests: text.split('\n').filter(Boolean).map(JSON.parse) }, null, 2));
}
