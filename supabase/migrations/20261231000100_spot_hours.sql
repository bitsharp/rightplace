-- Luca, Dec 31 2026: "Aggiungi anche opzionale orario di inizio e fine di un hotspot".
-- A night created on the map lives one night (06:00 -> 06:00), so its hours are plain wall-clock times of the city:
-- the client never needs the city's time zone. Information only: the spot still expires at 06:00.

alter table public.venues add column spot_starts_at time, add column spot_ends_at time;
alter table public.venues add constraint venues_hours_are_user_spot
  check ((spot_starts_at is null and spot_ends_at is null) or source = 'user');
comment on column public.venues.spot_starts_at is
  'Optional start of a night created on the map, wall clock of the city; before 06:00 means after midnight.';
comment on column public.venues.spot_ends_at is
  'Optional end of a night created on the map, wall clock of the city; up to 06:00 means after midnight.';

-- ---------------------------------------------------------------- rule
create function private.night_minute(p_time time) returns int
language sql immutable as $$
  select ((extract(hour from p_time) * 60 + extract(minute from p_time))::int + 1080) % 1440
$$;
comment on function private.night_minute(time) is 'Minutes since 06:00, when a night starts: 06:00 is 0, 05:59 is 1439.';
revoke all on function private.night_minute(time) from public, anon, authenticated;

-- Each time is optional. An end of 06:00 is the end of the night (1440), not its beginning.
create function private.valid_spot_hours(p_start time, p_end time, p_local_now time) returns boolean
language sql immutable set search_path = private as $$
  select p_end is null or (
    private.night_minute(p_local_now) < e.minute
    and (p_start is null or private.night_minute(p_start) < e.minute)
  )
  from (select coalesce(nullif(private.night_minute(p_end), 0), 1440) as minute) e
$$;
comment on function private.valid_spot_hours(time, time, time) is
  'True when the optional hours of a spot fit one night: the end after the start, within 06:00, not already passed.';
revoke all on function private.valid_spot_hours(time, time, time) from public, anon, authenticated;

-- ---------------------------------------------------------------- declare
-- The old five-argument call (apps not yet updated) keeps working through the defaults.
drop function public.declare_at_spot(double precision, double precision, text, text, text);
create function public.declare_at_spot(
  p_lat double precision, p_lng double precision, p_name text, p_intent text, p_audience text default 'friends',
  p_starts_at time default null, p_ends_at time default null
) returns table (venue_id uuid, declaration_id uuid)
language plpgsql security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_name text := btrim(p_name);
  v_lat double precision;
  v_lng double precision;
  v_city uuid;
  v_venue uuid;
begin
  if p_intent not in ('going', 'maybe') then
    raise exception 'INVALID_INTENT' using errcode = 'P0001';
  end if;
  if p_audience is null or p_audience not in ('city', 'friends') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  -- Miro, Dec 2026: a night open to the whole city only for the people enabled by the owner
  if p_audience = 'city' and not exists (
    select 1 from public.profiles where id = v_me and can_create_city_spots
  ) then
    raise exception 'CITY_SPOT_NOT_ALLOWED' using errcode = 'P0001';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  if not private.is_valid_spot_name(v_name) then
    raise exception 'INVALID_SPOT_NAME' using errcode = 'P0001';
  end if;
  -- ~10 m: the point is a place the user chose to publish, not their position (principle 3 does not apply)
  v_lat := round(p_lat::numeric, 4)::double precision;
  v_lng := round(p_lng::numeric, 4)::double precision;
  v_city := private.city_for_point(v_lat, v_lng);
  if v_city is null then
    raise exception 'OUT_OF_CITY' using errcode = 'P0001';
  end if;
  if not private.valid_spot_hours(
    p_starts_at, p_ends_at, (now() at time zone (select timezone from public.cities where id = v_city))::time
  ) then
    raise exception 'INVALID_SPOT_HOURS' using errcode = 'P0001';
  end if;

  v_venue := private.reusable_own_spot(v_me, v_name, v_lat, v_lng);
  if v_venue is null then
    insert into public.venues (city_id, google_place_id, name, kind, source, created_by, spot_expires_at, location, is_active, spot_audience,
                               spot_starts_at, spot_ends_at)
    values (v_city, 'spot:' || gen_random_uuid(), v_name, 'spot', 'user', v_me,
            public.night_end(public.current_night_date(v_city), (select timezone from public.cities where id = v_city)),
            st_setsrid(st_makepoint(v_lng, v_lat), 4326)::geography, true, p_audience,
            p_starts_at, p_ends_at)
    returning id into v_venue;
  else
    -- same spot re-declared: the author may also change who sees it and its hours
    update public.venues
       set spot_audience = p_audience, spot_starts_at = p_starts_at, spot_ends_at = p_ends_at
     where id = v_venue;
  end if;
  -- same code path as every declaration: one plan per night, night row, chat room
  return query select v_venue, public.declare(p_intent, v_venue);
end $$;
comment on function public.declare_at_spot(double precision, double precision, text, text, text, time, time) is
  'Privacy: creates the caller''s one spot per night (point rounded to ~10 m, validated name) and declares it; '
  'the author is stored but never returned or readable; the spot shows no numbers below 3 declarations; '
  'p_audience = friends keeps it to the author''s accepted followers (principle 6); '
  'p_audience = city only for profiles with can_create_city_spots (CITY_SPOT_NOT_ALLOWED otherwise); '
  'the optional hours are the city''s wall clock, chosen by the author, and reach only who sees the spot.';
revoke all on function public.declare_at_spot(double precision, double precision, text, text, text, time, time) from public, anon;
grant execute on function public.declare_at_spot(double precision, double precision, text, text, text, time, time) to authenticated, service_role;

-- ---------------------------------------------------------------- city map
drop function public.get_city_map(text, text);
create function public.get_city_map(p_city_slug text, p_view text default 'general')
returns table (
  venue_id uuid, name text, kind text, lat double precision, lng double precision,
  typical_level smallint, going_band text, maybe_band text, is_hot_spot boolean, is_sponsored boolean,
  friends_going text[], friends_going_ids uuid[], friends_count int, is_spot boolean, is_declarable boolean,
  is_estimate boolean, spot_starts_at text, spot_ends_at text
)
language plpgsql stable security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid;
  v_night date;
begin
  if p_view not in ('general', 'friends') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  v_city := private.active_city(p_city_slug);
  v_night := public.current_night_date(v_city);
  return query
  with tonight as (select * from private.tonight_declarations(v_city)),
  counts as (
    select t.venue_id, count(*) filter (where t.intent = 'going')::int as going,
           count(*) filter (where t.intent = 'maybe')::int as maybe
      from tonight t group by t.venue_id
  ),
  friends as (
    select t.venue_id, array_agg(p.handle order by p.handle) as handles, array_agg(p.id order by p.handle) as ids, count(*)::int as n
      from tonight t join public.profiles p on p.id = t.user_id
     where private.is_following(v_me, t.user_id) and not private.is_blocked_pair(v_me, t.user_id)
     group by t.venue_id
  ),
  base as (
    select v.id, v.name, v.kind, st_y(v.location::geometry) as lat, st_x(v.location::geometry) as lng,
           v.kind = 'spot' as spot,
           case when v.kind = 'spot' then 0::smallint else public.typical_level(v.id, now()) end as typical,
           coalesce(c.going, 0) as going, coalesce(c.maybe, 0) as maybe,
           -- estimated presence only on the general view: the friends map stays on real declarations
           case when p_view = 'general' then nb.going else 0 end as bot_going,
           case when p_view = 'general' then nb.maybe else 0 end as bot_maybe,
           f.handles, f.ids, f.n, private.venue_is_sponsored(v.id) as sponsored,
           to_char(v.spot_starts_at, 'HH24:MI') as starts, to_char(v.spot_ends_at, 'HH24:MI') as ends
      from public.venues v
      left join counts c on c.venue_id = v.id
      left join friends f on f.venue_id = v.id
      cross join lateral private.night_bot_counts(v.id, v_night) nb
     where v.city_id = v_city and v.is_active
       and private.spot_is_visible(v.kind, v.hidden_at, v.spot_expires_at)
       and private.spot_open_to(v.id, v_me)
  )
  select b.id, b.name, b.kind, b.lat, b.lng, b.typical,
         -- a spot below k = 3 shows no number at all, not even "pochi": its mere existence is the signal
         case when b.spot and b.going + b.maybe < 3 then null else public.attendance_band(b.going + b.bot_going) end,
         case when b.spot and b.going + b.maybe < 3 then null else public.attendance_band(b.maybe + b.bot_maybe) end,
         (b.going + b.maybe + b.bot_going + b.bot_maybe) >= 3, b.sponsored,
         case when p_view = 'friends' then b.handles end,
         case when p_view = 'friends' then b.ids end,
         case when p_view = 'friends' then b.n end,
         b.spot, b.spot,
         (b.bot_going + b.bot_maybe) > 0, b.starts, b.ends
    from base b
   where case
           -- below k = 3 a venue is at most a grey "typical dot" (principle 11), never a hot spot;
           -- a spot exists on the map only while someone has declared it
           when p_view = 'general' and b.spot then (b.going + b.maybe) >= 1
           when p_view = 'general' then (b.going + b.maybe + b.bot_going + b.bot_maybe) >= 3 or b.typical >= 1 or b.sponsored
           else coalesce(b.n, 0) > 0
         end;
end $$;
comment on function public.get_city_map(text, text) is
  'Privacy: turnout only as bands = real declarations + estimated presence (is_estimate, general view only); venues below 3 (real + estimated) are never hot spots; a spot below 3 has NULL bands and never has estimates; '
  'friends view lists handles and, aligned, the user ids of accepted follows only (ids serve avatar-urls, which re-checks visibility) and counts real declarations only; '
  'never returns the author of a spot (its optional hours, city wall clock, come with the row); a friends-only spot reaches only its author, the author''s accepted followers and who declared it (principles 1, 2, 6, 11).';
revoke all on function public.get_city_map(text, text) from public, anon;
grant execute on function public.get_city_map(text, text) to authenticated, service_role;

-- ---------------------------------------------------------------- venue detail
drop function public.get_venue_detail(uuid);
create function public.get_venue_detail(p_venue_id uuid)
returns table (
  venue_id uuid, name text, kind text, address text, opening_hours jsonb, google_place_id text,
  lat double precision, lng double precision,
  city_slug text, city_name text, country text, timezone text, taxi_number text,
  photo_url text, website_uri text, spot_starts_at text, spot_ends_at text
)
language plpgsql stable security definer set search_path = public, extensions as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
begin
  return query
  select v.id, v.name, v.kind, v.address, v.opening_hours, v.google_place_id,
         st_y(v.location::geometry), st_x(v.location::geometry),
         c.slug, c.name, c.country, c.timezone, c.taxi_phone,
         case when private.feature_enabled('venue_photo_apify') and v.photo_fetched_at > now() - interval '60 days'
              then v.photo_url end,
         v.website_uri, to_char(v.spot_starts_at, 'HH24:MI'), to_char(v.spot_ends_at, 'HH24:MI')
    from public.venues v
    join public.cities c on c.id = v.city_id
   where v.id = p_venue_id and v.is_active and c.is_active
     and private.spot_is_visible(v.kind, v.hidden_at, v.spot_expires_at)
     and private.spot_open_to(v.id, v_me);
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
end $$;
comment on function public.get_venue_detail(uuid) is
  'Privacy: catalog data only (venue, city, taxi number, cover photo URL while the flag is on and the URL is under 60 days old, website, a spot''s optional hours); nothing per-user; hidden or expired spots, and friends-only spots outside their audience, are NOT_FOUND.';
revoke all on function public.get_venue_detail(uuid) from public, anon;
grant execute on function public.get_venue_detail(uuid) to authenticated, service_role;
