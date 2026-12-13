-- 026: Outlier radar, media kit fix, trials and lifecycle emails.
-- Run via Supabase Dashboard > SQL Editor after 025. Safe to run more than once.

-- 1. Competitors get real numbers (the Audience page already asked for
--    follower_count and engagement_rate, which didn't exist, so the list was always empty).
alter table public.competitors add column if not exists follower_count integer;
alter table public.competitors add column if not exists engagement_rate numeric(7,4);
alter table public.competitors add column if not exists median_interactions integer;
alter table public.competitors add column if not exists last_synced_at timestamptz;
alter table public.competitors add column if not exists sync_error text;
create index if not exists competitors_last_synced_idx on public.competitors (last_synced_at nulls first);

-- 2. Their recent posts, for "posts doing 2x their normal".
create table if not exists public.competitor_posts (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.competitors(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  external_id text not null,
  caption text,
  image_url text,
  is_video boolean not null default false,
  posted_at timestamptz,
  likes integer not null default 0,
  comments integer not null default 0,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (competitor_id, external_id)
);
create index if not exists competitor_posts_user_posted_idx on public.competitor_posts (user_id, posted_at desc);
alter table public.competitor_posts enable row level security;
do $$
begin
  if not exists (select 1 from pg_policies where tablename = 'competitor_posts' and policyname = 'competitor_posts_owner_read') then
    create policy competitor_posts_owner_read on public.competitor_posts for select using (user_id = auth.uid());
  end if;
end $$;

-- 3. One free trial per person.
alter table public.users add column if not exists trial_used_at timestamptz;

-- 4. Lifecycle emails go out once per (person, kind, subscription/invoice).
create table if not exists public.email_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.users(id) on delete cascade,
  kind text not null,
  ref text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, kind, ref)
);
alter table public.email_log enable row level security;
