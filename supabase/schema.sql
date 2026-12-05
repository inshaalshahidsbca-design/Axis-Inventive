-- Axis Inventive: run this once in Supabase → SQL Editor → New query → Run.
-- It creates the tables and the file bucket the website uses. Safe to run again.

-- Contact messages, call requests and newsletter subscribers.
create table if not exists public.leads (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('inquiries', 'calls', 'subscribers')),
  reference   text not null unique,
  email       text,
  status      text,
  data        jsonb not null,
  created_at  timestamptz not null default now()
);
create index if not exists leads_kind_created_idx on public.leads (kind, created_at);
create unique index if not exists leads_one_subscription_per_email on public.leads (email) where kind = 'subscribers';

-- Everything edited in the admin panel: services, case studies, testimonials, clients, settings.
create table if not exists public.site_content (
  key         text primary key,
  value       jsonb not null,
  updated_at  timestamptz not null default now()
);

-- Only the website server (service role key) may read or write these tables.
-- Row Level Security with no policies blocks the public "anon" key completely.
alter table public.leads enable row level security;
alter table public.site_content enable row level security;

-- Public bucket for uploaded images, videos and captions (they are shown on the website).
insert into storage.buckets (id, name, public)
values ('uploads', 'uploads', true)
on conflict (id) do update set public = true;
