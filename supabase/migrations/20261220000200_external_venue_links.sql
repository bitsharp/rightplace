-- Dec 20 2026 (Luca: "tutti i locali si devono vedere"): every venue of an Xceed night goes on the map. A venue that
-- is not in our catalogue is looked up on Google Places by the Edge Function external-events-apify (Text Search, one
-- result), saved as a normal venue with upsert_search_place and linked here to the name Xceed uses, so the next
-- imports find it without asking Google again. A name Google does not find is remembered too (venue_id null) and
-- retried after 25 days, before the 30-day Places expiry hides the venue.

create table private.external_venue_links (
  source text not null check (source in ('xceed')),
  city_id uuid not null references public.cities (id) on delete cascade,
  name_key text not null check (name_key <> ''),
  venue_id uuid references public.venues (id) on delete set null,
  looked_up_at timestamptz not null default now(),
  primary key (source, city_id, name_key)
);
comment on table private.external_venue_links is
  'Xceed venue name -> our venue (found on Google Places); null when not found. Catalog data only, service role.';
alter table private.external_venue_links enable row level security;
revoke all on private.external_venue_links from public, anon, authenticated;

-- The venue of an event: the saved link first, then the name/coordinates match.
create function private.external_event_venue(p_city uuid, p_name text, p_lat double precision,
                                             p_lng double precision)
returns uuid language sql stable security definer set search_path = public as $$
  select coalesce(
    (select l.venue_id from private.external_venue_links l
       join public.venues v on v.id = l.venue_id and v.is_active
      where l.source = 'xceed' and l.city_id = p_city and l.name_key = private.venue_name_key(p_name)),
    private.match_event_venue(p_city, p_name, p_lat, p_lng))
$$;
revoke all on function private.external_event_venue(uuid, text, double precision, double precision)
  from public, anon, authenticated;

create or replace function public.import_external_events(p_source text, p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare v_written int;
begin
  if p_source is distinct from 'xceed' or p_rows is null or jsonb_typeof(p_rows) <> 'array' then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  with incoming as (
    select distinct on (t.url) t.*,
           coalesce(private.city_for_point(t.lat, t.lng),
                    (select c.id from public.cities c where c.slug = t.city_slug and c.is_active)) as city_id
      from jsonb_to_recordset(p_rows) as t(url text, title text, venue_name text, starts_at timestamptz,
                                           ends_at timestamptz, image_url text, lat double precision,
                                           lng double precision, city_slug text, genres jsonb, lineup jsonb,
                                           about text)
     where t.url ~* '^https://(www\.)?xceed\.me/[^[:space:]]*$' and length(t.url) <= 500
       and char_length(btrim(coalesce(t.title, ''))) between 1 and 200 and t.starts_at is not null
     order by t.url
  )
  insert into public.external_events as e (source, url, city_id, venue_id, title, venue_name, starts_at, ends_at,
                                           image_url, fetched_at, genres, lineup, about, lat, lng)
  select p_source, i.url, i.city_id, private.external_event_venue(i.city_id, i.venue_name, i.lat, i.lng),
         btrim(i.title), left(i.venue_name, 200), i.starts_at, i.ends_at,
         case when i.image_url ~* '^https://[^[:space:]@]+$' and length(i.image_url) <= 2000 then i.image_url end,
         now(), private.event_names(i.genres, 6), private.event_names(i.lineup, 12),
         nullif(left(btrim(i.about), 600), ''),
         case when i.lat between -90 and 90 and i.lng between -180 and 180 then i.lat end,
         case when i.lat between -90 and 90 and i.lng between -180 and 180 then i.lng end
    from incoming i
   where i.city_id is not null
  on conflict (url) do update
     set city_id = excluded.city_id, venue_id = excluded.venue_id, title = excluded.title,
         venue_name = excluded.venue_name, starts_at = excluded.starts_at, ends_at = excluded.ends_at,
         image_url = excluded.image_url, fetched_at = excluded.fetched_at, genres = excluded.genres,
         lineup = excluded.lineup, about = excluded.about, lat = excluded.lat, lng = excluded.lng;
  get diagnostics v_written = row_count;
  return v_written;
end $$;

-- ---------------------------------------------------------------- service role: what to look up, and the answer
create function public.external_venues_to_locate(p_limit int default 25)
returns table (city_slug text, city_name text, country text, lat double precision, lng double precision,
               radius_m int, venue_name text)
language sql stable security definer set search_path = public, extensions as $$
  select distinct on (c.id, private.venue_name_key(e.venue_name))
         c.slug, c.name, c.country, st_y(c.center::geometry), st_x(c.center::geometry), c.places_radius_m,
         e.venue_name
    from public.external_events e
    join public.cities c on c.id = e.city_id and c.is_active
   where e.venue_id is null and e.lat is null
     and private.venue_name_key(e.venue_name) <> ''
     and coalesce(e.ends_at, e.starts_at + interval '8 hours') > now()
     and not exists (select 1 from private.external_venue_links l
                      where l.source = e.source and l.city_id = e.city_id
                        and l.name_key = private.venue_name_key(e.venue_name)
                        and l.looked_up_at > now() - interval '25 days')
   order by c.id, private.venue_name_key(e.venue_name), e.starts_at
   limit least(greatest(coalesce(p_limit, 25), 1), 50)
$$;
comment on function public.external_venues_to_locate(int) is
  'Privacy: service_role only; venue names of upcoming Xceed nights not yet linked to a venue (public event data).';
revoke all on function public.external_venues_to_locate(int) from public, anon, authenticated;
grant execute on function public.external_venues_to_locate(int) to service_role;

create function public.link_external_venue(p_city_slug text, p_venue_name text, p_venue_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_city uuid := (select id from public.cities where slug = p_city_slug);
  v_key text := private.venue_name_key(p_venue_name);
  v_linked int;
begin
  if v_city is null or v_key = '' then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  insert into private.external_venue_links (source, city_id, name_key, venue_id, looked_up_at)
  values ('xceed', v_city, v_key, p_venue_id, now())
  on conflict (source, city_id, name_key) do update set venue_id = excluded.venue_id, looked_up_at = now();
  update public.external_events e set venue_id = p_venue_id
   where p_venue_id is not null and e.city_id = v_city and e.venue_id is null
     and private.venue_name_key(e.venue_name) = v_key;
  get diagnostics v_linked = row_count;
  return v_linked;
end $$;
comment on function public.link_external_venue(text, text, uuid) is
  'Privacy: service_role only; links an Xceed venue name to a catalog venue (or remembers it was not found).';
revoke all on function public.link_external_venue(text, text, uuid) from public, anon, authenticated;
grant execute on function public.link_external_venue(text, text, uuid) to service_role;
