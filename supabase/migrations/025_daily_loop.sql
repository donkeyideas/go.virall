-- 025: The daily loop.
-- Run via Supabase Dashboard > SQL Editor after 024. Safe to run more than once.
--
-- 1. platform_posts + platform_post_snapshots: the posts every sync already scrapes,
--    kept instead of thrown away (finding C3). Powers "this post is doing 2.3x your
--    normal", posting rhythm, best posts and the account score.
-- 2. Sync bookkeeping: failures back off instead of being dropped forever (finding C2).
-- 3. push_tokens: Expo push tokens from the app.
-- 4. briefs: one Morning Brief per user per day (content + when it was sent).
-- 5. users.welcome_sent_at, posts.reminded_at: so emails and reminders go out once.

-- 1 ────────────────────────────────────────────────────────────────────────
create table if not exists public.platform_posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  platform_account_id uuid not null references public.platform_accounts(id) on delete cascade,
  platform text not null,
  external_id text not null,
  caption text,
  image_url text,
  is_video boolean not null default false,
  posted_at timestamptz,
  likes integer not null default 0,
  comments integer not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (platform_account_id, external_id)
);
create index if not exists platform_posts_account_posted_idx on public.platform_posts (platform_account_id, posted_at desc);
create index if not exists platform_posts_user_posted_idx on public.platform_posts (user_id, posted_at desc);

create table if not exists public.platform_post_snapshots (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.platform_posts(id) on delete cascade,
  likes integer not null default 0,
  comments integer not null default 0,
  captured_at timestamptz not null default now()
);
create index if not exists platform_post_snapshots_post_idx on public.platform_post_snapshots (post_id, captured_at desc);

alter table public.platform_posts enable row level security;
alter table public.platform_post_snapshots enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'platform_posts' and policyname = 'platform_posts_owner_read') then
    create policy platform_posts_owner_read on public.platform_posts for select using (user_id = auth.uid());
  end if;
end $$;

-- 2 ────────────────────────────────────────────────────────────────────────
alter table public.platform_accounts add column if not exists sync_failures integer not null default 0;
alter table public.platform_accounts add column if not exists next_sync_at timestamptz;
-- Accounts stranded by the old manual-refresh code (status 'error' was never retried).
update public.platform_accounts set sync_status = 'healthy', next_sync_at = now()
where sync_status = 'error' and disconnected_at is null;

-- 3 ────────────────────────────────────────────────────────────────────────
create table if not exists public.push_tokens (
  token text primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  platform text not null check (platform in ('ios', 'android')),
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);
alter table public.push_tokens enable row level security;

-- 4 ────────────────────────────────────────────────────────────────────────
create table if not exists public.briefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  brief_date date not null,
  content jsonb not null,
  emailed_at timestamptz,
  pushed_at timestamptz,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, brief_date)
);
alter table public.briefs enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'briefs' and policyname = 'briefs_owner_read') then
    create policy briefs_owner_read on public.briefs for select using (user_id = auth.uid());
  end if;
end $$;

-- 5 ────────────────────────────────────────────────────────────────────────
alter table public.users add column if not exists welcome_sent_at timestamptz;
alter table public.posts add column if not exists reminded_at timestamptz;
