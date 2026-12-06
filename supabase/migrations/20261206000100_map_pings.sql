-- Prompt 29: live map. When someone declares (or changes, or cancels) tonight, each follower who may see them on the
-- friends map gets a content-free "ping" row; their open map listens to it over Realtime and reloads get_city_map.
-- declarations is not readable by clients and must not become so: the ping only says "reload", never who, where or why.

create table public.map_pings (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index map_pings_user_created_idx on public.map_pings (user_id, created_at);

alter table public.map_pings enable row level security;
create policy map_pings_own_read on public.map_pings for select to authenticated using (user_id = auth.uid());
revoke all on public.map_pings from public, anon, authenticated;
grant select on public.map_pings to authenticated;
comment on table public.map_pings is
  'Privacy: a ping only means "reload the map" for its recipient; no declarant, venue or intent is stored. Rows are readable '
  'only by their recipient, written only by the declarations trigger, and purged after 10 minutes.';

-- Same audience as the friends view of get_city_map: accepted followers, no block, account not deleted, never the
-- declarant. Cancelling an already expired declaration (the purge job) is silent. Dedup: one ping per recipient per 5 s.
create or replace function private.ping_map_followers() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_declarant uuid := coalesce(new.user_id, old.user_id);
begin
  if tg_op = 'DELETE' and old.expires_at <= now() then
    return old;
  end if;
  if tg_op = 'UPDATE' and (new.intent, new.night_id, new.event_id) is not distinct from (old.intent, old.night_id, old.event_id) then
    return new;
  end if;
  insert into public.map_pings (user_id)
  select f.follower_id
    from public.follows f
    join public.profiles p on p.id = f.follower_id and p.deleted_at is null
   where f.followee_id = v_declarant and f.status = 'accepted' and f.follower_id <> v_declarant
     and not private.is_blocked_pair(f.follower_id, v_declarant)
     and not exists (select 1 from public.map_pings m
                      where m.user_id = f.follower_id and m.created_at > now() - interval '5 seconds');
  return coalesce(new, old);
end $$;

create trigger declarations_ping_map after insert or update or delete on public.declarations
  for each row execute function private.ping_map_followers();

create or replace function private.purge_map_pings() returns void
language sql security definer set search_path = public as $$
  delete from public.map_pings where created_at < now() - interval '10 minutes'
$$;
revoke all on function private.ping_map_followers(), private.purge_map_pings() from public, anon, authenticated;

select cron.schedule('purge-map-pings', '*/10 * * * *', 'select private.purge_map_pings()');

-- Realtime evaluates the select policy per subscriber: each client receives only its own pings.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'map_pings') then
    alter publication supabase_realtime add table public.map_pings;
  end if;
end $$;
