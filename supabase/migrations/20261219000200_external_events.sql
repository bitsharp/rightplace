-- Dec 2026 (Luca: "Usa apify"): the nights of the main venues of Milano and Las Palmas, scraped from Xceed by the
-- Apify actor hypebridge/xceed-events-scraper, shown as tiles above the venue grid of the former Friends tab.
-- Accepted risk: Xceed does not license its listings (docs/external-events-apify.md). Only public event data is
-- stored (title, venue name, times, link, image link): never personal data. Written only by the Edge Function
-- external-events-apify with the service role; users read the upcoming ones through get_external_events.
-- Kill switch: update private.feature_flags set enabled = false where name = 'external_events';

create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('xceed')),
  url text not null unique check (url ~ '^https://'),
  city_id uuid not null references public.cities (id) on delete cascade,
  venue_id uuid references public.venues (id) on delete set null,
  title text not null check (char_length(title) between 1 and 200),
  venue_name text check (char_length(venue_name) <= 200),
  starts_at timestamptz not null,
  ends_at timestamptz,
  image_url text check (image_url ~ '^https://'),
  fetched_at timestamptz not null default now()
);
create index external_events_city_idx on public.external_events (city_id, starts_at);
comment on table public.external_events is
  'Third-party nights (Xceed via Apify) shown in the venue grid. Public event data only; service role writes, '
  'clients read through get_external_events.';
alter table public.external_events enable row level security;
revoke all on public.external_events from anon, authenticated;

insert into private.feature_flags (name, enabled) values ('external_events', true) on conflict (name) do nothing;

-- The venue of an event: same city, not a spot, nearest within 300 m whose name contains the other; else same name.
create function private.match_event_venue(p_city uuid, p_name text, p_lat double precision, p_lng double precision)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select v.id from public.venues v
      where v.city_id = p_city and v.is_active and v.kind <> 'spot' and p_lat is not null and p_lng is not null
        and st_dwithin(v.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, 300)
        and (v.name ilike '%' || p_name || '%' or p_name ilike '%' || v.name || '%')
      order by st_distance(v.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography)
      limit 1),
    (select v.id from public.venues v
      where v.city_id = p_city and v.is_active and v.kind <> 'spot' and lower(v.name) = lower(p_name)
      limit 1))
$$;
revoke all on function private.match_event_venue(uuid, text, double precision, double precision) from public, anon, authenticated;

-- ---------------------------------------------------------------- import (service_role only)
-- p_rows: [{url, title, venue_name, starts_at, ends_at, image_url, lat, lng}]. Only https://xceed.me links of events
-- in an active city (by coordinates) are kept; an image link that is not https is dropped, the event stays.
create function public.import_external_events(p_source text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_written int;
begin
  if p_source is distinct from 'xceed' or p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  with incoming as (
    select distinct on (t.url) t.*, private.city_for_point(t.lat, t.lng) as city_id
      from jsonb_to_recordset(p_rows) as t(url text, title text, venue_name text, starts_at timestamptz,
                                           ends_at timestamptz, image_url text, lat double precision, lng double precision)
     where t.url ~* '^https://(www\.)?xceed\.me/[^[:space:]]*$' and length(t.url) <= 500
       and char_length(btrim(coalesce(t.title, ''))) between 1 and 200 and t.starts_at is not null
     order by t.url
  )
  insert into public.external_events as e (source, url, city_id, venue_id, title, venue_name, starts_at, ends_at,
                                           image_url, fetched_at)
  select p_source, i.url, i.city_id, private.match_event_venue(i.city_id, i.venue_name, i.lat, i.lng),
         btrim(i.title), left(i.venue_name, 200), i.starts_at, i.ends_at,
         case when i.image_url ~* '^https://[^[:space:]@]+$' and length(i.image_url) <= 2000 then i.image_url end,
         now()
    from incoming i
   where i.city_id is not null
  on conflict (url) do update
     set city_id = excluded.city_id, venue_id = excluded.venue_id, title = excluded.title,
         venue_name = excluded.venue_name, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
         image_url = excluded.image_url, fetched_at = excluded.fetched_at;
  get diagnostics v_written = row_count;
  return v_written;
end $$;
comment on function public.import_external_events(text, jsonb) is
  'Privacy: service_role only; stores public event data (Xceed via Apify, accepted risk) of active cities, no personal '
  'data, no image copy (only https links).';
revoke all on function public.import_external_events(text, jsonb) from public, anon, authenticated;
grant execute on function public.import_external_events(text, jsonb) to service_role;

-- ---------------------------------------------------------------- read
create function public.get_external_events(p_city_slug text default null, p_limit int default 30)
returns table (
  event_id uuid, title text, venue_name text, venue_id uuid, starts_at timestamptz, ends_at timestamptz,
  image_url text, url text, source text
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid;
begin
  if not private.feature_enabled('external_events') then
    return;
  end if;
  if p_city_slug is null then
    select p.city_id into v_city from public.profiles p join public.cities c on c.id = p.city_id and c.is_active
     where p.id = v_me;
  end if;
  v_city := coalesce(v_city, private.active_city(coalesce(p_city_slug, 'milano')));
  return query
  select e.id, e.title, e.venue_name, e.venue_id, e.starts_at, e.ends_at, e.image_url, e.url, e.source
    from public.external_events e
   where e.city_id = v_city
     and coalesce(e.ends_at, e.starts_at + interval '8 hours') > now()
     and e.starts_at < now() + interval '14 days'
   order by e.starts_at, e.title
   limit least(greatest(coalesce(p_limit, 30), 1), 60);
end $$;
comment on function public.get_external_events(text, int) is
  'Privacy: no personal data; the upcoming third-party nights (Xceed via Apify) of the caller''s city or p_city_slug, '
  'next 14 days, nothing when the external_events flag is off.';
revoke all on function public.get_external_events(text, int) from public, anon;
grant execute on function public.get_external_events(text, int) to authenticated;

-- ---------------------------------------------------------------- cleanup
create function private.purge_external_events() returns void
language sql security definer set search_path = public as $$
  delete from public.external_events
   where coalesce(ends_at, starts_at + interval '8 hours') < now() - interval '1 day'
$$;
revoke all on function private.purge_external_events() from public, anon, authenticated;
select cron.schedule('purge-external-events', '50 4 * * *', 'select private.purge_external_events()');
