import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../emailjs-contact.js', import.meta.url), 'utf8');
const config = { publicKey: 'public-test', serviceId: 'service-test', templateId: 'inquiry-test', bookingTemplateId: 'booking-test' };
function setup(overrides = {}, response = { ok: true }) {
  const requests = [];
  const context = { window: { AXIS_EMAILJS: { ...config, ...overrides } }, AbortController, setTimeout, clearTimeout,
    fetch: async (url, options) => { requests.push({ url, ...JSON.parse(options.body) }); return response; } };
  vm.runInNewContext(source, context);
  return { send: context.window.sendAxisInquiry, requests };
}
function form() {
  const data = new FormData();
  for (const [name, value] of Object.entries({ name: 'Test Person', email: 'test@example.com', message: 'Project brief', service: 'VR Development', company: 'Test Studio', budget: '$5,000', consent: 'on', date: '2026-10-10', time: '14:30', timezone: 'Asia/Karachi' })) data.set(name, value);
  return data;
}
test('inquiries map all fields to EmailJS and set reply-to', async () => {
  const { send, requests } = setup();
  await send(form());
  assert.equal(requests.length, 1);
  assert.equal(requests[0].template_id, 'inquiry-test');
  assert.equal(requests[0].template_params.reply_to, 'test@example.com');
  for (const key of ['name', 'email', 'company', 'service', 'budget', 'message']) assert.equal(requests[0].template_params[key], form().get(key));
});
test('call requests use their own template and preserve date, time and timezone', async () => {
  const { send, requests } = setup();
  await send(form(), 'booking');
  assert.equal(requests[0].template_id, 'booking-test');
  for (const key of ['date', 'time', 'timezone']) assert.equal(requests[0].template_params[key], form().get(key));
});
test('missing configuration, consent and honeypot prevent sending', async () => {
  const unconfigured = setup({ publicKey: '' });
  await assert.rejects(unconfigured.send(form()), /not available/);
  assert.equal(unconfigured.requests.length, 0);
  const { send, requests } = setup();
  const missingConsent = form(); missingConsent.delete('consent');
  await assert.rejects(send(missingConsent), /agree/);
  const spam = form(); spam.set('website', 'spam');
  await assert.rejects(send(spam), /Unable/);
  assert.equal(requests.length, 0);
});
test('EmailJS rejection never reports success', async () => {
  const { send } = setup({}, { ok: false, status: 429 });
  await assert.rejects(send(form()), /Too many requests/);
});
