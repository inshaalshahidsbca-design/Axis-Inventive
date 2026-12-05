# Connect the inquiry form to EmailJS

The homepage and Contact Us inquiry forms send through EmailJS. No Node backend is required for these forms. They become active after you add your three account values.

1. In [EmailJS](https://dashboard.emailjs.com/), connect your email provider under Email Services and copy the Service ID.
2. Create an email template. Set **To Email** to `info@axisinventive.com` (or your receiving inbox) directly in the dashboard. Set **Reply To** to `{{reply_to}}` and **From Name** to `{{from_name}}`. Keep the sender address associated with your connected email service.
3. Use subject `New Axis inquiry: {{service}}` and this template body:

```text
Name: {{name}}
Email: {{email}}
Company / Studio: {{company}}
Service: {{service}}
Estimated budget: {{budget}}

Project details:
{{message}}

Consent: {{consent}}
```

4. Copy the Template ID and your account Public Key. Fill in `emailjs-config.js`:

```js
window.AXIS_EMAILJS = Object.freeze({
  publicKey: 'YOUR_PUBLIC_KEY',
  serviceId: 'YOUR_SERVICE_ID',
  templateId: 'YOUR_TEMPLATE_ID'
});
```

5. If using EmailJS domain restrictions, allow your website domain and your local preview origin while testing. Deploy `emailjs-config.js` and `emailjs-contact.js` alongside the HTML and `app.js`.
6. Send one inquiry with your own email address and confirm it arrives in your inbox and EmailJS history. Reply to it to verify Reply To.

Only the public key belongs in this browser configuration. Do not enter a private key, email password, or Gemini API key.

Success is shown only after EmailJS accepts the request. On failure, the form retains its content. Inquiry and call-request forms now use EmailJS instead of local backend storage.

## Introductory calls: Google Meet, Zoom, or another provider

In `emailjs-config.js`, set `AXIS_BOOKING.url` to your real scheduling page and leave `type: 'schedule'`. Configure Google Meet or Zoom in that scheduling service. The introductory-call buttons will open a dialog with a **Choose a time** link instead of the request form.

If you already have a direct Google Meet or Zoom meeting link, paste it into `url` and set `type: 'meeting'`. Visitors will see **Open meeting link**. A direct link does not reserve a time or create a calendar invitation.

Leave `url` blank to collect preferred times through EmailJS instead. Create a second email template with the same To Email, From Name, and Reply To settings as above. Set its subject to `Introductory call request from {{name}}` and use this body:

```text
Name: {{name}}
Reply email: {{email}}
Preferred date: {{date}}
Preferred time: {{time}}
Time zone: {{timezone}}

Project:
{{message}}

Consent: {{consent}}
```

Paste this template's ID into `bookingTemplateId`. Confirm the requested time manually and email your Google Meet or Zoom link to the visitor. EmailJS sends the request; it does not create meetings or check your calendar.

Implementation follows the official [EmailJS send API](https://www.emailjs.com/docs/rest-api/send/).
