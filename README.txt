AXIS INVENTIVE — COMPLETE DESIGN UPGRADE

QUICK START
For inquiry emails and Google Meet / Zoom call links, follow EMAILJS-SETUP.md.
Enter the EmailJS IDs/public key and booking URL in emailjs-config.js.
1. Install Node.js 22 or newer.
2. Open a terminal in this folder.
3. Copy .env.example to .env. Put your Google Gemini API key in GEMINI_API_KEY.
   You can leave the key blank while testing the design.
4. Run: npm start
5. Open: http://localhost:3000
No npm install is needed; the server uses Node built-in modules.

FEATURES
- Full-width, muted, looping hero video using your original YouTube reel.
- Your 10 original services, descriptions, features, navigation and inquiry options.
- The intro, navigation and footer use your original logo image, without extra brand text.
- Client-logo and work image carousels, About Us and Contact Us pages.
- Responsive layouts and desktop mouse animation with reduced-motion support.
- Private project inquiries and call requests with confirmation references.
- WhatsApp floating button, LinkedIn, Instagram, Facebook and YouTube links.
- AI assistant with conversation context, service guidance, project planning and human handoff.

ASSETS FOLDER (images, video, logos)
All media lives in assets/. File names are lower-case words joined with hyphens.
  assets/brand/        Axis Inventive logos (axis-inventive-logo.webp is used in the header,
                       intro and footer; CSS turns it white on dark backgrounds).
  assets/clients/      Client logos for the "Our clients" strip, named after the client.
  assets/banners/      One or more website banners per service: <service-slug>-01.jpg, -02.jpg ...
                       The slug matches the service page (service-<slug>.html) and
                       portfolio-content.json. The -01 banner is the service's cover image.
  assets/portfolio/    Project images used in portfolio entries and showcases.
  assets/process/      The four home page process cards, numbered in order
                       (01 discover, 02 design, 03 develop, 04 launch and grow).
  assets/showcase/     Portrait (3:4) photos for the home showcase galleries; some are reused on About.
  assets/heroes/       Wide photos behind the page title: <service-slug>.jpg for each service page, contact.jpg for Contact Us
                       (set as "heroImage" in portfolio-content.json; without one the page zooms into its banner).
  assets/about/        Images for the About section and About page.
  assets/backgrounds/  Decorative backgrounds (footer smoke).
  assets/videos/       Videos (showreel.mp4 is the home hero and the reels section).
  assets/uploads/      Created by the admin panel for uploaded files.
To add an image: put it in the matching folder with a clear hyphenated name, then reference it
as assets/<folder>/<name> (in portfolio-content.json for services and projects, then run
npm run build:pages). Avoid spaces and special characters in file names.

AI ASSISTANT
GEMINI_API_KEY stays in .env on the server. Never paste it into app.js or index.html.
The default model is gemini-3.8-flash; GEMINI_MODEL can change it to a model your account supports.
The server sends conversations to Google Gemini using the generateContent API.
Review Google's data policy for your API account before launch.
Edit studio-knowledge.json to update the assistant's studio information, then restart.
No API key was supplied with this package, so live model calls have not been tested.
Without a key, the widget gives an honest unavailable message and a WhatsApp handoff.
Per-IP limits, an hourly global cap and an output limit bound usage. Set account spending limits too.
The assistant cannot send emails, create bookings, quote fixed prices or access private files.

DEPLOYMENT
Use the included Node server on a host with a persistent filesystem and one Node process.
Set PUBLIC_ORIGIN to your exact HTTPS website origin, e.g. https://example.com (no trailing slash).
Set DATA_DIR to an absolute persistent directory for inquiry storage and back it up.
Set GEMINI_API_KEY in the hosting environment or the private .env file.
Use HTTPS on your host. Do not deploy .env, data or backend files as public static assets.
If running behind a proxy, the server conservatively rate-limits the proxy address; it does not trust client-provided forwarded headers.
For multiple server instances, move inquiry storage and rate limits to a shared database/service.
VS Code Live Server can preview the design, but it does not run the contact or AI endpoints.

EXISTING CONTACT FORM AND VIDEO
The project inquiry form saves requests privately in DATA_DIR/inquiries.jsonl.
Book a Call saves a preferred date, time and timezone in DATA_DIR/call-requests.jsonl.
Requests are pending: the studio must contact the visitor to confirm availability.
No calendar event or automatic email notification is sent. Check requests regularly.
Run node leads.mjs to read inquiries and call requests privately in your terminal.
Use persistent storage and an operational process to follow up before launch.
WhatsApp opens your original number: +92 371 8064140.
YouTube needs an HTTP(S) page and internet access; direct file opening can cause player errors.
Stop/Play removes or restarts the background video. Reduced-motion visitors start with it off.
Watch full reel opens the original video with sound and controls.

VERIFICATION
Run: npm test
Backend tests cover private-file protection,
origin checks, missing-key behavior, AI request structure, input limits, provider failures and rate limits.
AI responses in tests use a mocked provider. No real emails or paid API calls were sent.

OFFICIAL API REFERENCES
https://ai.google.dev/api/generate-content
https://ai.google.dev/api/generate-content

SERVICE PAGES AND PORTFOLIO
Open services.html for the complete service directory.
Open portfolio.html for all entries, with filters for service and entry type.
Each of the 10 services has a service-*.html page with:
- Service description and capabilities
- Two portfolio/concept cards with a project detail dialog
- Service-specific approach and inquiry links
- Navigation to the previous and next service
- Shared AI assistant, contact and social navigation

PORTFOLIO CONTENT
There are 20 gallery entries: 3 entries retained from your original website and 17
clearly labeled concept examples. Concept examples are not presented as completed
client work. Covers are illustrative; the car cover uses your supplied image.

To replace examples with your own work:
1. Add your project images inside assets/.
2. Edit portfolio-content.json. Find the service and its projects array.
3. Set title, description, image (e.g. assets/my-project.jpg), kind (original or concept),
   and caption. Keep every project id unique.
4. Run: npm run build:pages
5. Restart npm start if you changed which pages are generated.

The generator shares navigation, branding and footer from index.html.
Service pages and portfolio.html are generated files: edit portfolio-content.json,
service-pages.css or build-pages.mjs, then rebuild, to keep changes repeatable.
A project inquiry opens the Contact Us page with that service already selected.
The tests verify that all 15 HTML pages are served while source/config files remain private.
Browser screenshot verification was unavailable in the build environment.

CLIENT LOGO BELT AND VIDEO TESTIMONIALS
The eight client logos move continuously in one horizontal row. Pause/resume is
available, hover pauses motion, and reduced-motion preferences disable auto movement.
The video testimonials section is landscape, with a horizontal card row.
No testimonial videos were supplied, so it honestly shows “Client videos coming soon”.
To populate it, edit testimonial-videos.js with approved names/company and a YouTube
video ID, or an assets/filename.mp4 path. Optional WebVTT captions are supported.
YouTube videos should have captions added on YouTube. Videos never autoplay.
Run the Node server for local MP4 playback. Provide real videos before promoting
the testimonial section as completed.

FEATURED WORKS
Featured projects use a responsive 3/2/1-column grid without an internal scrollbar.
GEMINI SETUP
Create a key in https://aistudio.google.com/apikey and set GEMINI_API_KEY privately
on your server. Set GEMINI_MODEL to a generateContent model available to your account.
Restart the server after changing environment variables. Live Gemini calls have not
been tested because no key was supplied. Never place a key in client-side JavaScript.

ADMIN PAGE
Manage portfolio projects, client video testimonials and service text at /admin.html.
1. Put a long, unique password in .env: ADMIN_PASSWORD=your-password
2. Restart npm start, then open http://localhost:3000/admin.html and sign in.
Without ADMIN_PASSWORD the admin page stays turned off.
- Portfolio projects: add, edit, reorder or delete. Upload a cover image (JPG, PNG, WebP).
  Saving regenerates portfolio.html and the service pages automatically.
- Client testimonials: paste a YouTube link, or upload an MP4 (up to 300 MB) with optional
  .vtt captions. They are stored in testimonials.json and appear on the home page.
- Services: edit headline, description, tag, features, tags and cover image.
Uploads are saved in assets/uploads/. Back up portfolio-content.json, testimonials.json
and assets/uploads/ along with your data directory. Always use HTTPS in production so
the password and session cookie are encrypted. Sessions last 12 hours.
