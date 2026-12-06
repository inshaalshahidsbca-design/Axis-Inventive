<div align="center">

<img src="assets/brand/axis-inventive-logo.webp" alt="Axis Inventive" width="220">

# Axis Inventive — Studio Website

**Spatial ideas, made real.**
The website of Axis Inventive, a studio for architectural visualization, 3D, VR and web.

[**Live site →**](https://axisinventive.vercel.app)

![Node](https://img.shields.io/badge/Node.js-22%2B-339933?logo=node.js&logoColor=white)
![Vercel](https://img.shields.io/badge/Deployed%20on-Vercel-000000?logo=vercel)
![Supabase](https://img.shields.io/badge/Data-Supabase-3ECF8E?logo=supabase&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?logo=google&logoColor=white)
![No dependencies](https://img.shields.io/badge/npm%20install-not%20needed-blue)

</div>

---

## ✨ Features

| | |
|---|---|
| 🎬 **Video hero** | Full-width looping showreel, with reduced-motion support |
| 🧭 **10 service pages** | Each with capabilities, projects, process and an inquiry link |
| 🖼️ **Portfolio** | Filterable by service and entry type, with project detail dialogs |
| 🤖 **Nelon AI assistant** | Answers studio questions with Google Gemini and hands off to the team |
| 📩 **Inquiries & call booking** | Private forms with reference numbers, plus EmailJS notifications |
| 🛠️ **Admin panel** | Edit projects, testimonials and service text at `/admin.html` |
| 🌗 **Themes & polish** | Light/dark theme, responsive layouts, client-logo belt, video testimonials |
| 🔒 **Security** | Allow-listed public files, origin checks, rate limits, server-side API keys |

## 🧰 Tech stack

- **Frontend:** HTML, CSS and plain JavaScript (no framework)
- **Backend:** one Node.js server ([server.mjs](server.mjs)) built on Node's own modules only
- **Data:** Supabase when configured, otherwise local files in `data/`
- **AI:** Google Gemini `generateContent` API
- **Hosting:** Vercel ([vercel.json](vercel.json) sends every request to [api/index.mjs](api/index.mjs))

## 🚀 Quick start

```bash
# Requires Node.js 22 or newer. No npm install needed.
cp .env.example .env      # then fill in your keys
npm start                 # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm start` | Runs the site locally |
| `npm test` | Runs the test suite |
| `npm run build:pages` | Rebuilds the service and portfolio pages from `portfolio-content.json` |
| `npm run supabase:migrate` | Copies local content to Supabase |

## 🔑 Environment variables

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Turns on the AI assistant (server-side only, never in client code) |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` | Main and backup Gemini models |
| `ADMIN_PASSWORD`, `ADMIN_EMAIL` | Sign-in for the admin panel (it stays off without a password) |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_BUCKET` | Keeps data and uploads on Vercel |
| `PUBLIC_ORIGIN` | Optional: your exact site URL, e.g. `https://axisinventive.com` |

> On Vercel, set these under **Project → Settings → Environment Variables**, then redeploy.
> Vercel's disk is temporary, so use Supabase for anything that must last.

## 📁 Project structure

```
├── index.html, about.html, contact.html, services.html, portfolio.html
├── service-*.html          # Generated service pages (edit portfolio-content.json instead)
├── server.mjs              # Web server: pages, AI chat, forms, admin
├── api/index.mjs           # Vercel entry point
├── admin.mjs / store.mjs   # Admin API and storage (Supabase or files)
├── build-pages.mjs         # Page generator
├── portfolio-content.json  # Services and projects
├── studio-knowledge.json   # What the AI assistant knows about the studio
├── assets/                 # brand, clients, banners, portfolio, heroes, videos…
├── supabase/schema.sql     # Database schema
└── tests/                  # Node test runner suites
```

## 🖼️ Updating content

- **Projects and services:** use `/admin.html`, or edit `portfolio-content.json` and run `npm run build:pages`.
- **Images:** add them under the matching `assets/` folder, using lowercase hyphenated file names.
- **AI knowledge:** edit `studio-knowledge.json`.
- **Email setup:** see [EMAILJS-SETUP.md](EMAILJS-SETUP.md). **Database setup:** see [SUPABASE-SETUP.md](SUPABASE-SETUP.md).

## ✅ Testing

```bash
npm test
```

The tests cover private-file protection, origin checks, AI request handling and limits, admin validation, Supabase storage and the service page layouts. AI calls in the tests use a mocked provider.

---

<div align="center">
© Axis Inventive · Karachi
</div>
