// Sends contact and booking forms through EmailJS using the keys in emailjs-config.js.
window.sendAxisInquiry = async function (data, kind = 'inquiry') {
  const config = window.AXIS_EMAILJS;
  const templateId = kind === 'booking' ? (config?.bookingTemplateId?.trim() || config?.templateId) : config?.templateId;
  if (!config?.publicKey?.trim() || !config?.serviceId?.trim() || !templateId?.trim()) {
    throw new Error('Online inquiries are not available yet. Please email info@axisinventive.com or use WhatsApp.');
  }
  if (!data.has('consent')) throw new Error('Please agree to be contacted about your inquiry.');
  if (data.get('website')) throw new Error('Unable to send this inquiry. Please contact us directly.');
  const value = key => String(data.get(key) || '').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        service_id: config.serviceId.trim(),
        template_id: templateId.trim(),
        user_id: config.publicKey.trim(),
        template_params: {
          to_email: 'info@axisinventive.com',
          from_name: value('name'), reply_to: value('email'),
          name: value('name'), email: value('email'),
          company: value('company') || 'Not provided',
          service: value('service') || 'Not selected',
          budget: value('budget') || 'Not selected',
          message: value('message'), consent: 'Agreed to be contacted',
          date: value('date'), time: value('time'), timezone: value('timezone'),
          request_type: kind
        }
      })
    });
    if (!response.ok) throw new Error(response.status === 429
      ? 'Too many requests. Please wait a minute before trying again.'
      : 'Your inquiry could not be sent. Please try again or email info@axisinventive.com.');
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Sending took too long to confirm. Please contact us directly if you are unsure whether it arrived.');
    throw error;
  } finally { clearTimeout(timer); }
};

// Newsletter sign-ups: emails the studio inbox with the subscriber's address.
window.sendAxisNewsletter = async function (email) {
  const config = window.AXIS_EMAILJS;
  const templateId = config?.newsletterTemplateId?.trim();
  if (!config?.publicKey?.trim() || !config?.serviceId?.trim() || !templateId) throw new Error('Newsletter email is not configured.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: controller.signal,
      body: JSON.stringify({ service_id: config.serviceId.trim(), template_id: templateId, user_id: config.publicKey.trim(),
        template_params: { to_email: 'info@axisinventive.com', email, reply_to: email, subscriber_email: email, page: location.pathname, date: new Date().toLocaleString(), request_type: 'newsletter' } })
    });
    if (!response.ok) throw new Error('Newsletter email could not be sent.');
  } finally { clearTimeout(timer); }
};
