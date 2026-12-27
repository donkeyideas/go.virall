-- 028: Light / Dark / System replaces the three dashboard themes (Dec 2026 redesign).
-- Everyone now sees the Neon Editorial design; this column picks light or dark.
-- Old Glassmorphic users (dark) start on Dark, everyone else on Light. New users get System.
alter table public.users add column if not exists appearance text not null default 'system';

do $$ begin
  alter table public.users add constraint users_appearance_check check (appearance in ('light','dark','system'));
exception when duplicate_object then null;
end $$;

update public.users
set appearance = case when theme = 'glassmorphic' then 'dark' else 'light' end
where appearance = 'system' and created_at < now();
