-- 024: First five minutes.
-- Run via Supabase Dashboard > SQL Editor after 023. Safe to run more than once.
--
-- 1. handle_previews: cache + rate limit for the public "score my handle" box.
-- 2. audience_snapshots.engagement_rate could not hold 10 or more, so small accounts
--    with good engagement silently lost their history (finding C7). Widened.
-- 3. New users start on Neon Editorial, the look of the site they signed up from.

-- 1 ────────────────────────────────────────────────────────────────────────
create table if not exists public.handle_previews (
  id uuid primary key default gen_random_uuid(),
  platform text not null,
  handle text not null,
  ip_hash text not null,
  ok boolean not null default true,
  result jsonb,
  created_at timestamptz not null default now()
);
create index if not exists handle_previews_lookup_idx on public.handle_previews (platform, handle, created_at desc);
create index if not exists handle_previews_ip_idx on public.handle_previews (ip_hash, created_at desc);

-- Service role only. No policies means nobody else can read or write it.
alter table public.handle_previews enable row level security;

-- 2 ────────────────────────────────────────────────────────────────────────
alter table public.audience_snapshots alter column engagement_rate type numeric(7,4);
alter table public.competitor_snapshots alter column engagement_rate type numeric(7,4);

-- platform_accounts.engagement_rate was added outside the repo's migrations;
-- widen it only if it has the same too-small type.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'platform_accounts' and column_name = 'engagement_rate'
      and data_type = 'numeric' and numeric_precision is not null and numeric_precision - numeric_scale < 3
  ) then
    alter table public.platform_accounts alter column engagement_rate type numeric(7,4);
  end if;
end $$;

-- 3 ────────────────────────────────────────────────────────────────────────
alter table public.users alter column theme set default 'neon-editorial';

-- Optional housekeeping, any time: delete previews older than 30 days.
-- delete from public.handle_previews where created_at < now() - interval '30 days';
