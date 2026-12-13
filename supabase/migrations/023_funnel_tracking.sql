-- 023: Funnel tracking.
-- Run via Supabase Dashboard > SQL Editor after 022. Safe to run more than once.
--
-- 1. The signup trigger also writes a 'signed_up' event to user_events.
-- 2. admin_funnel_cohorts(weeks): the funnel by weekly signup cohort, for Admin > Funnel.
-- 3. Free plan feature text says exactly what the limits are.

-- 1 ────────────────────────────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.users (id, email, display_name, handle)
    values (
      new.id,
      new.email,
      coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), split_part(new.email, '@', 1)),
      public.make_unique_handle(split_part(new.email, '@', 1))
    )
    on conflict (id) do nothing;

    insert into public.user_events (user_id, event_name, properties, device)
    values (
      new.id,
      'signed_up',
      jsonb_build_object('provider', coalesce(new.raw_app_meta_data->>'provider', 'email')),
      'server'
    );
  exception when others then
    -- Never block account creation over the profile row or the event.
    raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  end;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2 ────────────────────────────────────────────────────────────────────────
-- "Came back" = any sign of activity at least N days after signup: a product
-- event, last_seen_at (written on every authenticated request from Phase 1 on),
-- or a fresh sign-in. eligible_dN counts only users old enough to be measured.
create or replace function public.admin_funnel_cohorts(weeks int default 12)
returns table (
  cohort_week date,
  signups bigint,
  finished_onboarding bigint,
  connected_account bigint,
  used_a_feature bigint,
  hit_a_limit bigint,
  saw_paywall bigint,
  eligible_d1 bigint,
  returned_d1 bigint,
  eligible_d7 bigint,
  returned_d7 bigint,
  paying bigint
)
language sql stable security definer set search_path = public as $$
  with a as (
    select au.id, au.created_at, au.last_sign_in_at, date_trunc('week', au.created_at)::date as wk
    from auth.users au
    where au.created_at >= date_trunc('week', now()) - make_interval(weeks => greatest(weeks, 1) - 1)
  ),
  j as (
    select a.*, u.onboarded_at, u.last_seen_at
    from a left join public.users u on u.id = a.id
  ),
  flags as (
    select
      j.wk, j.id, j.created_at,
      j.onboarded_at is not null as onboarded,
      exists (select 1 from public.platform_accounts p where p.user_id = j.id) as connected,
      (exists (select 1 from public.content_generations g where g.user_id = j.id)
        or exists (select 1 from public.chat_messages c where c.user_id = j.id and c.role = 'user')
        or exists (select 1 from public.posts po where po.user_id = j.id)) as used,
      exists (select 1 from public.user_events e where e.user_id = j.id and e.event_name = 'limit_reached') as limited,
      exists (select 1 from public.user_events e where e.user_id = j.id and e.event_name = 'paywall_viewed') as paywalled,
      greatest(
        coalesce(j.last_seen_at, '-infinity'),
        coalesce(j.last_sign_in_at, '-infinity'),
        coalesce((select max(e.created_at) from public.user_events e
                  where e.user_id = j.id and e.event_name <> 'signed_up'), '-infinity')
      ) as last_active,
      exists (select 1 from public.subscriptions s where s.user_id = j.id and s.status in ('active', 'trialing')) as pays
    from j
  )
  select
    wk,
    count(*),
    count(*) filter (where onboarded),
    count(*) filter (where connected),
    count(*) filter (where used),
    count(*) filter (where limited),
    count(*) filter (where paywalled),
    count(*) filter (where created_at <= now() - interval '1 day'),
    count(*) filter (where created_at <= now() - interval '1 day' and last_active >= created_at + interval '1 day'),
    count(*) filter (where created_at <= now() - interval '7 days'),
    count(*) filter (where created_at <= now() - interval '7 days' and last_active >= created_at + interval '7 days'),
    count(*) filter (where pays)
  from flags
  group by wk
  order by wk desc;
$$;

revoke all on function public.admin_funnel_cohorts(int) from public, anon, authenticated;
grant execute on function public.admin_funnel_cohorts(int) to service_role;

create index if not exists user_events_user_name_idx on public.user_events (user_id, event_name);

-- 3 ────────────────────────────────────────────────────────────────────────
update public.subscription_plans set features = array[
  '1 connected account',
  '5 AI generations per month',
  '5 AI strategist messages a day',
  'Hook score on every draft, unlimited'
] where tier = 'free';
