-- Dec 20 2026 (Luca): the Xceed nights go on the map and in the venue page, which shows the type of night (music
-- genres, line-up, description, times) and the poster first. Still only public event data (docs/external-events-apify.md).
-- The actor often gives no coordinates: the venue is now also found by its name contained in the event's venue name
-- ("Alcatraz" in "Alcatraz Milano"), ignoring case and accents, whole words only and never with a name shorter than
-- 5 letters ("Bar" never links "Bar Magenta").

alter table public.external_events
  add column genres text[] not null default '{}' check (cardinality(genres) <= 6),
  add column lineup text[] not null default '{}' check (cardinality(lineup) <= 12),
  add column about text check (char_length(about) <= 600),
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180);

-- Lower case, no accents, only letters and digits between single spaces, without the city name.
create function private.venue_name_key(p_name text) returns text
language sql immutable set search_path = pg_catalog as $$
  select btrim(regexp_replace(
    regexp_replace(
      translate(lower(coalesce(p_name, '')), 'àáâäãåèéêëìíîïòóôöõùúûüñçß', 'aaaaaaeeeeiiiiooooouuuuncs'),
      '[^a-z0-9]+', ' ', 'g'),
    '(^| )(milano|milan|las palmas|gran canaria)( |$)', ' ', 'g'))
$$;
revoke all on function private.venue_name_key(text) from public, anon, authenticated;

create or replace function private.match_event_venue(p_city uuid, p_name text, p_lat double precision,
                                                     p_lng double precision)
returns uuid language sql stable security definer set search_path = public, extensions as $$
  with candidates as (
    select v.id, v.location, private.venue_name_key(v.name) as v_key, private.venue_name_key(p_name) as e_key
      from public.venues v
     where v.city_id = p_city and v.is_active and v.kind <> 'spot'
  )
  select coalesce(
    -- Near the event's coordinates, either name containing the other.
    (select c.id from candidates c
      where p_lat is not null and p_lng is not null and c.v_key <> '' and c.e_key <> ''
        and st_dwithin(c.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography, 300)
        and (strpos(c.e_key, c.v_key) > 0 or strpos(c.v_key, c.e_key) > 0)
      order by st_distance(c.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography)
      limit 1),
    -- Same name.
    (select c.id from candidates c where c.v_key <> '' and c.v_key = c.e_key limit 1),
    -- One name, as whole words, inside the other; the closest in length wins.
    (select c.id from candidates c
      where least(char_length(c.v_key), char_length(c.e_key)) >= 5
        and (strpos(' ' || c.e_key || ' ', ' ' || c.v_key || ' ') > 0
             or strpos(' ' || c.v_key || ' ', ' ' || c.e_key || ' ') > 0)
      order by abs(char_length(c.v_key) - char_length(c.e_key)), c.id
      limit 1))
$$;
revoke all on function private.match_event_venue(uuid, text, double precision, double precision)
  from public, anon, authenticated;

-- A JSON array of strings, trimmed (1-80 characters), without duplicates, at most p_max.
create function private.event_names(p_list jsonb, p_max int) returns text[]
language sql immutable set search_path = pg_catalog as $$
  select coalesce(array_agg(n order by first_at), '{}')
    from (select n, min(ord) as first_at
            from jsonb_array_elements_text(case when jsonb_typeof(p_list) = 'array' then p_list else '[]' end)
                 with ordinality as x(raw, ord), lateral (select btrim(x.raw) as n) t
           where char_length(n) between 1 and 80
           group by n
           order by min(ord)
           limit p_max) picked
$$;
revoke all on function private.event_names(jsonb, int) from public, anon, authenticated;

-- ---------------------------------------------------------------- import (service_role only)
-- p_rows: [{url, title, venue_name, starts_at, ends_at, image_url, lat, lng, city_slug, genres, lineup, about}].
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
  select p_source, i.url, i.city_id, private.match_event_venue(i.city_id, i.venue_name, i.lat, i.lng),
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
comment on function public.import_external_events(text, jsonb) is
  'Privacy: service_role only; stores public event data (Xceed via Apify, accepted risk) of active cities (found by '
  'coordinates, else by city slug): title, venue, times, genres, line-up names, description; no personal data, no '
  'image copy (only https links).';

-- The events already stored may now find their venue.
update public.external_events e
   set venue_id = private.match_event_venue(e.city_id, e.venue_name, e.lat, e.lng)
 where e.venue_id is null;

-- ---------------------------------------------------------------- read
drop function public.get_external_events(text, int);
create function public.get_external_events(p_city_slug text default null, p_limit int default 30)
returns table (
  event_id uuid, title text, venue_name text, venue_id uuid, starts_at timestamptz, ends_at timestamptz,
  image_url text, url text, source text, genres text[], lineup text[], about text,
  lat double precision, lng double precision
)
language plpgsql stable security definer set search_path = public, extensions as $$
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
  select e.id, e.title, e.venue_name, e.venue_id, e.starts_at, e.ends_at, e.image_url, e.url, e.source,
         e.genres, e.lineup, e.about,
         coalesce(st_y(v.location::geometry), e.lat), coalesce(st_x(v.location::geometry), e.lng)
    from public.external_events e
    left join public.venues v on v.id = e.venue_id and v.is_active
   where e.city_id = v_city
     and coalesce(e.ends_at, e.starts_at + interval '8 hours') > now()
     and e.starts_at < now() + interval '14 days'
   order by e.starts_at, e.title
   limit least(greatest(coalesce(p_limit, 30), 1), 100);
end $$;
comment on function public.get_external_events(text, int) is
  'Privacy: no personal data; the upcoming third-party nights (Xceed via Apify) of the caller''s city or p_city_slug, '
  'next 14 days, with genres, line-up names, description and the point to draw them (the venue''s, else the '
  'event''s); nothing when the external_events flag is off.';
revoke all on function public.get_external_events(text, int) from public, anon;
grant execute on function public.get_external_events(text, int) to authenticated;
