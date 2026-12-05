# Store the website's data in Supabase

Once this is set up, everything the website saves goes to Supabase:

- contact messages, call requests and newsletter subscribers
- everything you change in the admin panel: services, portfolio, case studies, page text, testimonials, clients and Connections settings
- every image, video and caption you upload

Without Supabase keys, the site keeps using files on the server, so nothing breaks.

## 1. Create the project (about 2 minutes)

1. Sign in at supabase.com and click **New project**.
2. Choose a name (for example `axis-inventive`), a strong database password and the region closest to your visitors.
3. Wait until the project is ready.

## 2. Create the tables and the file bucket

1. In Supabase, open **SQL Editor** and click **New query**.
2. Paste everything from `supabase/schema.sql` and click **Run**. You should see "Success".
   This creates:
   - the `leads` table (messages, calls, subscribers)
   - the `site_content` table (admin content)
   - the public `uploads` bucket for images and videos

## 3. Put the keys in `.env`

1. In Supabase, open **Project Settings → API** (in newer projects, **API Keys**). Copy:
   - the **Project URL**, for example `https://abcd1234.supabase.co`
   - the **service_role** key (in newer projects, a **secret** key that starts with `sb_secret_`)
2. Open `.env` in this folder and add the two values:

   ```
   SUPABASE_URL=https://abcd1234.supabase.co
   SUPABASE_SERVICE_ROLE_KEY=paste-the-key-here
   ```

Keep this key secret. It can read and change all of your data. Only `.env` and your host's environment settings may contain it. Never paste it into a browser file, a chat or an email. If it ever leaks, roll the key in Supabase and update `.env`.

## 4. Copy what you already have (one time)

```
npm run supabase:migrate
```

This copies your existing messages, subscribers, admin content and `assets/uploads` files. You can run it again safely, because anything already in Supabase is skipped.

## 5. Restart the website

```
npm start
```

In the admin panel, open **Connections**. Storage should now show **Supabase (database + file storage)**.

## Hosting (Render, Railway, a VPS, …)

Set these environment variables in the host's dashboard. Don't upload `.env`.

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`
- `GEMINI_API_KEY`
- `PUBLIC_ORIGIN` (for example `https://axisinventive.com`)

Every time the server starts, it loads the latest content from Supabase and rebuilds the pages. That means a host that wipes its disk on each deploy still shows your latest edits. Uploaded files are served from the Supabase bucket.

## Good to know

- **File size:** the free Supabase plan accepts files up to 50 MB. For longer videos, use a YouTube link (the admin panel accepts YouTube links everywhere videos are used), or raise the limit on a paid plan.
- **Backups:** you can see and export your data in Supabase under **Table Editor** and **Storage**. Paid plans add daily backups.
- **Privacy:** Row Level Security is on and there are no public policies, so only your server can read messages and subscribers.
