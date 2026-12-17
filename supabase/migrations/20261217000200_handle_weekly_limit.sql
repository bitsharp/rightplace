-- 0056 — @tag changes: up to 5 every 7 days (Luca, Dec 2026, after the Miro note "non si può cambiare nome più di 2
-- volte di fila"). Replaces "one free change, then one every 30 days" (0028). Onboarding stays free and uncounted.
-- The window starts at the first counted change and lasts 7 days; the 6th change inside it is refused.
-- handle_free_change_used (0028) is no longer read; it stays only so the deployed client keeps parsing the profile.

alter table public.profiles
  add column handle_window_started_at timestamptz,
  add column handle_window_changes smallint not null default 0;
comment on column public.profiles.handle_window_started_at is
  'Start of the current 7-day @tag change window (first change counted in it); null = no change yet. Own row only.';
comment on column public.profiles.handle_window_changes is
  '@tag changes counted in the current window (max 5); written only by set_handle/regenerate_handle. Own row only.';
comment on column public.profiles.handle_free_change_used is
  'Deprecated by 0056 (weekly @tag limit): no longer read.';

create function private.count_handle_change(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_confirmed_at timestamptz;
  v_started_at timestamptz;
  v_changes smallint;
begin
  select handle_confirmed_at, handle_window_started_at, handle_window_changes
    into v_confirmed_at, v_started_at, v_changes
    from public.profiles where id = p_user for update;
  -- onboarding: free, and the clock does not start
  if v_confirmed_at is null then return; end if;
  if v_started_at is null or v_started_at <= now() - interval '7 days' then
    update public.profiles
       set handle_window_started_at = now(), handle_window_changes = 1, handle_changed_at = now()
     where id = p_user;
    return;
  end if;
  if v_changes >= 5 then
    raise exception 'HANDLE_CHANGE_TOO_SOON' using errcode = 'P0001';
  end if;
  update public.profiles
     set handle_window_changes = v_changes + 1, handle_changed_at = now()
   where id = p_user;
end $$;
revoke all on function private.count_handle_change(uuid) from public;
comment on function private.count_handle_change(uuid) is
  'Counts one @tag change of p_user in the 7-day window or raises HANDLE_CHANGE_TOO_SOON after 5; free before confirm_handle().';

create or replace function public.set_handle(p_handle text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_handle text := private.normalize_handle(p_handle);
  v_current text;
begin
  if not private.is_valid_handle(v_handle) then
    raise exception 'INVALID_HANDLE' using errcode = 'P0001';
  end if;
  if private.handle_blocked(v_handle) then
    raise exception 'HANDLE_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  select handle into v_current from public.profiles where id = v_me for update;
  if v_current = v_handle then return v_handle; end if;
  begin
    update public.profiles set handle = v_handle where id = v_me;
  exception when unique_violation then
    raise exception 'HANDLE_TAKEN' using errcode = 'P0001';
  end;
  -- after the update: a taken handle is refused without counting (the raise undoes everything anyway)
  perform private.count_handle_change(v_me);
  return v_handle;
end $$;
comment on function public.set_handle(text) is
  'Privacy: the handle is the only public identity (the client warns not to use a real name); free until confirm_handle(), '
  'then at most 5 changes every 7 days; reserved and banned words refused, uniqueness case-insensitive because handles are stored lowercase.';

create or replace function public.regenerate_handle() returns text
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_handle text := public.generate_handle();
begin
  update public.profiles set handle = v_handle where id = v_me;
  perform private.count_handle_change(v_me);
  return v_handle;
end $$;
comment on function public.regenerate_handle() is
  'Privacy: swaps the caller''s public handle for a random animale.colore, free until confirm_handle(), then at most 5 changes '
  'every 7 days; no personal data involved.';
