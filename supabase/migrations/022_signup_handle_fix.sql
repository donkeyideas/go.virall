-- 022: Signup never fails because of the handle.
-- Run via Supabase Dashboard > SQL Editor. Safe to run more than once.
--
-- Before: handle = the part of the email before the @, lowercased and stripped.
-- If another user already had that handle (johnsmith@yahoo.com after
-- john.smith@gmail.com, a second info@ address), or it was under 3 or over 30
-- characters, the insert failed and Supabase rolled back the whole signup with
-- "Database error saving new user".
--
-- After: same handle when it's free; otherwise a short suffix; padded or trimmed
-- to fit 3-30 characters. If inserting the profile still fails for any reason,
-- the signup itself goes through and the app's onboarding fallback creates the
-- profile row.

create or replace function public.make_unique_handle(seed text)
returns text language plpgsql as $$
declare
  base text;
  candidate text;
  i int := 0;
begin
  base := lower(regexp_replace(coalesce(seed, ''), '[^a-zA-Z0-9_]', '', 'g'));
  base := lower(base);
  if length(base) < 3 then base := rpad(coalesce(nullif(base, ''), 'user'), 3, '_'); end if;
  base := left(base, 24);  -- leave room for a suffix

  candidate := base;
  while exists (select 1 from public.users where handle = candidate) loop
    i := i + 1;
    if i > 20 then
      candidate := left(base, 21) || '_' || substr(md5(random()::text || clock_timestamp()::text), 1, 8);
      exit;
    end if;
    candidate := base || '_' || substr(md5(random()::text), 1, 4);
  end loop;
  return candidate;
end; $$;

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
  exception when others then
    -- Never block account creation over the profile row.
    raise warning 'handle_new_user failed for %: %', new.id, sqlerrm;
  end;
  return new;
end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Quick check after running: should return 0 rows once onboarding has caught up.
-- select a.id, a.email from auth.users a left join public.users u on u.id = a.id where u.id is null;
