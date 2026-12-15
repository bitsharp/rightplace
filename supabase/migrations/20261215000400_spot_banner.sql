-- Miro, Dec 2026 (item 12): an optional banner photo for a night created on the map (spot, source = 'user').
-- Private bucket, upload only under the author's own prefix, no read policy: the photo is served only through the
-- spot-banner-urls Edge Function, which signs what get_spot_banner_paths says the caller may see (same audience as
-- the spot: spot_is_visible + spot_open_to). Principle 5: the file is queued for removal with the spot row.
-- Principle 7: a reported spot that gets hidden takes its banner with it.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('spot-banners', 'spot-banners', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg'];

create policy "own prefix upload spot banners" on storage.objects for insert to authenticated
  with check (bucket_id = 'spot-banners' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "own prefix delete spot banners" on storage.objects for delete to authenticated
  using (bucket_id = 'spot-banners' and (storage.foldername(name))[1] = auth.uid()::text);

-- No column grant: clients never read venues.banner_path directly.
alter table public.venues add column banner_path text;
alter table public.venues add constraint venues_banner_is_user_spot check (banner_path is null or source = 'user');

-- ---------------------------------------------------------------- set / clear (author only)
create function public.set_spot_banner(p_venue_id uuid, p_path text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_previous text;
begin
  -- exactly <my id>/<uuid>.jpg: nobody can attach somebody else's file
  if p_path is not null
     and p_path !~ ('^' || v_me::text || '/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$') then
    raise exception 'INVALID_BANNER_PATH' using errcode = 'P0001';
  end if;
  select banner_path into v_previous from public.venues
   where id = p_venue_id and source = 'user' and created_by = v_me and spot_expires_at > now()
   for update;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  if v_previous is not null and v_previous is distinct from p_path then
    insert into private.storage_deletion_queue (bucket_id, object_path) values ('spot-banners', v_previous);
  end if;
  update public.venues set banner_path = p_path where id = p_venue_id;
end $$;
comment on function public.set_spot_banner(uuid, text) is
  'Privacy: only the author of a live spot; the path must be <caller id>/<uuid>.jpg (null removes it); the previous file is queued for removal; who sees it is decided by get_spot_banner_paths.';
revoke all on function public.set_spot_banner(uuid, text) from public, anon;
grant execute on function public.set_spot_banner(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------- read (for the Edge Function, with the caller's JWT)
create function public.get_spot_banner_paths(p_venue_ids uuid[])
returns table (venue_id uuid, banner_path text)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare v_me uuid := private.require_user();
begin
  if coalesce(array_length(p_venue_ids, 1), 0) > 100 then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  return query
  select v.id, v.banner_path from public.venues v
   where v.id = any (p_venue_ids) and v.banner_path is not null and v.is_active
     and private.spot_is_visible(v.kind, v.hidden_at, v.spot_expires_at)
     and private.spot_open_to(v.id, v_me);
end $$;
comment on function public.get_spot_banner_paths(uuid[]) is
  'Privacy: storage paths of banners of spots the caller may see (visible, not hidden, friends-only spots only to their audience); never the author; signed for 1 hour by spot-banner-urls.';
revoke all on function public.get_spot_banner_paths(uuid[]) from public, anon;
grant execute on function public.get_spot_banner_paths(uuid[]) to authenticated, service_role;

-- ---------------------------------------------------------------- the file leaves with the spot
create function private.queue_spot_banner_removal() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.banner_path is not null then
    insert into private.storage_deletion_queue (bucket_id, object_path) values ('spot-banners', old.banner_path);
  end if;
  return old;
end $$;
revoke all on function private.queue_spot_banner_removal() from public, anon, authenticated;

create trigger venues_spot_banner_removal after delete on public.venues
  for each row execute function private.queue_spot_banner_removal();
