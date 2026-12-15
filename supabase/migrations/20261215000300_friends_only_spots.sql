-- Miro, Dec 2026 (item 9): a night created on the map can be "solo amici". A friends-only spot does not reach the
-- city: map (both views), venue page, stats, recommendations and declarations open only to its author, the author's
-- accepted followers (principle 6, no block) and whoever already declared it. Everything else is unchanged.

alter table public.venues
  add column spot_audience text not null default 'city' check (spot_audience in ('city', 'friends'));
alter table public.venues
  add constraint venues_friends_only_is_user_spot check (spot_audience = 'city' or source = 'user');
comment on column public.venues.spot_audience is
  'Who sees a user spot: city (everyone) or friends (author, accepted followers of the author, declarants). Not readable by clients.';

-- ---------------------------------------------------------------- helper
create function private.spot_open_to(p_venue uuid, p_viewer uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (
    select 1 from public.venues v
     where v.id = p_venue and v.spot_audience = 'friends'
       and v.created_by is distinct from p_viewer
       and not (private.is_following(p_viewer, v.created_by) and not private.is_blocked_pair(p_viewer, v.created_by))
       and not exists (select 1 from public.declarations d join public.nights n on n.id = d.night_id
                        where n.venue_id = v.id and d.user_id = p_viewer and d.expires_at > now())
  )
$$;
comment on function private.spot_open_to(uuid, uuid) is
  'True unless the venue is a friends-only spot and the viewer is neither its author, an accepted follower of the author (no block) nor one of its declarants.';
revoke all on function private.spot_open_to(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- declare at a point: + audience
drop function public.declare_at_spot(double precision, double precision, text, text);
create function public.declare_at_spot(
  p_lat double precision, p_lng double precision, p_name text, p_intent text, p_audience text default 'city'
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

  v_venue := private.reusable_own_spot(v_me, v_name, v_lat, v_lng);
  if v_venue is null then
    insert into public.venues (city_id, google_place_id, name, kind, source, created_by, spot_expires_at, location, is_active, spot_audience)
    values (v_city, 'spot:' || gen_random_uuid(), v_name, 'spot', 'user', v_me,
            public.night_end(public.current_night_date(v_city), (select timezone from public.cities where id = v_city)),
            st_setsrid(st_makepoint(v_lng, v_lat), 4326)::geography, true, p_audience)
    returning id into v_venue;
  else
    -- same spot re-declared: the author may also change who sees it
    update public.venues set spot_audience = p_audience where id = v_venue;
  end if;
  -- same code path as every declaration: one plan per night, night row, chat room
  return query select v_venue, public.declare(p_intent, v_venue);
end $$;
comment on function public.declare_at_spot(double precision, double precision, text, text, text) is
  'Privacy: creates the caller''s one spot per night (point rounded to ~10 m, validated name) and declares it; '
  'the author is stored but never returned or readable; the spot shows no numbers below 3 declarations; '
  'p_audience = friends keeps it to the author''s accepted followers (principle 6).';
revoke all on function public.declare_at_spot(double precision, double precision, text, text, text) from public, anon;
grant execute on function public.declare_at_spot(double precision, double precision, text, text, text) to authenticated, service_role;

-- ---------------------------------------------------------------- declare: friends-only spots only within their audience
create or replace function public.declare(p_intent text, p_venue_id uuid default null, p_event_id uuid default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_me uuid := private.require_user();
  v_night uuid;
  v_id uuid;
begin
  if p_intent not in ('going', 'maybe') then
    raise exception 'INVALID_INTENT' using errcode = 'P0001';
  end if;
  if num_nonnulls(p_venue_id, p_event_id) <> 1 then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  if p_venue_id is not null then
    if not exists (select 1 from public.venues v join public.cities c on c.id = v.city_id
                    where v.id = p_venue_id and v.is_active and c.is_active
                      and private.spot_is_visible(v.kind, v.hidden_at, v.spot_expires_at)
                      and private.spot_open_to(v.id, v_me)) then
      raise exception 'VENUE_NOT_ACTIVE' using errcode = 'P0001';
    end if;
    v_night := private.ensure_night(p_venue_id,
      public.current_night_date((select city_id from public.venues where id = p_venue_id)));
  elsif not exists (select 1 from public.events e join public.venues v on v.id = e.venue_id
                     where e.id = p_event_id and e.ends_at > now() and e.cancelled_at is null and v.is_active) then
    raise exception 'EVENT_NOT_ACTIVE' using errcode = 'P0001';
  end if;

  -- one plan per night: a new declaration replaces any other active one
  delete from public.declarations
   where user_id = v_me and expires_at > now()
     and not (night_id is not distinct from v_night and event_id is not distinct from p_event_id);

  if v_night is not null then
    insert into public.declarations (user_id, night_id, intent) values (v_me, v_night, p_intent)
    on conflict (user_id, night_id) do update set intent = excluded.intent
    returning id into v_id;
  else
    insert into public.declarations (user_id, event_id, intent) values (v_me, p_event_id, p_intent)
    on conflict (user_id, event_id) do update set intent = excluded.intent
    returning id into v_id;
  end if;
  return v_id;
end $$;
comment on function public.declare(text, uuid, uuid) is
  'Privacy: records the caller''s plan; others only ever see it as a k≥3 band or, if they are accepted followers, by handle.';

-- ---------------------------------------------------------------- city map
create or replace function public.get_city_map(p_city_slug text, p_view text default 'general')
returns table (
  venue_id uuid, name text, kind text, lat double precision, lng double precision,
  typical_level smallint, going_band text, maybe_band text, is_hot_spot boolean, is_sponsored boolean,
  friends_going text[], friends_going_ids uuid[], friends_count int, is_spot boolean, is_declarable boolean,
  is_estimate boolean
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
           f.handles, f.ids, f.n, private.venue_is_sponsored(v.id) as sponsored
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
         case when p_view = 'friends' then b.handles[1:5] end,
         case when p_view = 'friends' then b.ids[1:5] end,
         case when p_view = 'friends' then b.n end,
         b.spot, b.spot,
         (b.bot_going + b.bot_maybe) > 0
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
  'never returns the author of a spot; a friends-only spot reaches only its author, the author''s accepted followers and who declared it (principles 1, 2, 6, 11).';
revoke all on function public.get_city_map(text, text) from public, anon;
grant execute on function public.get_city_map(text, text) to authenticated, service_role;

-- ---------------------------------------------------------------- venue stats
create or replace function public.get_venue_stats(p_venue_id uuid, p_segment text default 'all')
returns table (
  going_band text, maybe_band text, avg_age numeric, female_pct int, male_pct int, other_pct int,
  friends jsonb, is_sponsored boolean, is_estimate boolean
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid;
  v_kind text;
  v_bot_going int;
  v_bot_maybe int;
begin
  if p_segment not in ('going', 'maybe', 'all') then
    raise exception 'INVALID_ARGUMENT' using errcode = 'P0001';
  end if;
  select city_id, kind into v_city, v_kind from public.venues
   where id = p_venue_id and is_active and private.spot_is_visible(kind, hidden_at, spot_expires_at)
     and private.spot_open_to(id, v_me);
  if v_city is null then
    raise exception 'NOT_FOUND' using errcode = 'P0001';
  end if;
  select b.going, b.maybe into v_bot_going, v_bot_maybe
    from private.night_bot_counts(p_venue_id, public.current_night_date(v_city)) b;
  return query
  with tonight as (
    select t.user_id, t.intent, p.handle, p.birth_date, p.gender
      from private.tonight_declarations(v_city) t join public.profiles p on p.id = t.user_id
     where t.venue_id = p_venue_id
  ),
  seg as (select * from tonight where p_segment = 'all' or intent = p_segment),
  agg as (
    select count(*)::int as n,
           count(*) filter (where intent = 'going')::int as n_going,
           count(*) filter (where intent = 'maybe')::int as n_maybe,
           avg(extract(year from age(current_date, birth_date))) as avg_age,
           count(*) filter (where gender = 'female')::numeric as f,
           count(*) filter (where gender = 'male')::numeric as m,
           count(*) filter (where gender = 'other')::numeric as o
      from seg
  )
  select case when v_kind = 'spot' and (select count(*) from tonight) < 3 then null
              else public.attendance_band((select count(*)::int from tonight where intent = 'going') + v_bot_going) end,
         case when v_kind = 'spot' and (select count(*) from tonight) < 3 then null
              else public.attendance_band((select count(*)::int from tonight where intent = 'maybe') + v_bot_maybe) end,
         -- k-anonymity (principle 2): statistics about people use REAL declarations only (estimates never count towards k),
         -- no statistic about a group smaller than 3, and in "all" every non-empty sub-group must reach 3 too,
         -- otherwise "all" minus "going" would expose the rest
         case when a.k_ok then round(a.avg_age) end,
         case when a.k_ok then round(100 * a.f / a.n)::int end,
         case when a.k_ok then round(100 * a.m / a.n)::int end,
         case when a.k_ok then round(100 * a.o / a.n)::int end,
         coalesce((
           select jsonb_agg(jsonb_build_object('user_id', t.user_id, 'handle', t.handle, 'age_band', public.age_band(t.birth_date),
                                               'gender', t.gender, 'intent', t.intent) order by t.handle)
             from tonight t
            where private.is_following(v_me, t.user_id) and not private.is_blocked_pair(v_me, t.user_id)
         ), '[]'::jsonb),
         private.venue_is_sponsored(p_venue_id),
         (v_bot_going + v_bot_maybe) > 0
    from (select agg.*, agg.n >= 3 and agg.n_going not in (1, 2) and agg.n_maybe not in (1, 2) as k_ok from agg) a;
end $$;
comment on function public.get_venue_stats(uuid, text) is
  'Privacy: bands = real declarations + estimated presence (is_estimate; NULL for a spot below 3 people); average age and gender split are computed on real declarations only and are NULL when the segment (or any non-empty sub-group of "all") has fewer than 3 real people; '
  'friends lists user id/handle/age band/gender/intent of accepted follows only (never estimates); a friends-only spot is NOT_FOUND outside its audience.';
revoke all on function public.get_venue_stats(uuid, text) from public, anon;
grant execute on function public.get_venue_stats(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------- venue detail
create or replace function public.get_venue_detail(p_venue_id uuid)
returns table (
  venue_id uuid, name text, kind text, address text, opening_hours jsonb, google_place_id text,
  lat double precision, lng double precision,
  city_slug text, city_name text, country text, timezone text, taxi_number text,
  photo_url text, website_uri text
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
         v.website_uri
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
  'Privacy: catalog data only (venue, city, taxi number, cover photo URL while the flag is on and the URL is under 60 days old, website); nothing per-user; hidden or expired spots, and friends-only spots outside their audience, are NOT_FOUND.';
revoke all on function public.get_venue_detail(uuid) from public, anon;
grant execute on function public.get_venue_detail(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------- recommended venue
create or replace function public.get_recommended_venue(p_city_slug text)
returns table (venue_id uuid, name text, kind text, reason text, is_estimate boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_me uuid := private.require_user();
  v_city uuid := private.active_city(p_city_slug);
  v_night date := public.current_night_date(v_city);
begin
  return query
  select v.id, v.name, v.kind, 'history'::text, (nb.going + nb.maybe) > 0
    from public.search_history h join public.venues v on v.id = h.venue_id
    cross join lateral private.night_bot_counts(v.id, v_night) nb
   where h.user_id = v_me and v.city_id = v_city and v.is_active and v.kind <> 'spot'
   order by h.searched_at desc limit 1;
  if found then return; end if;

  return query
  with real as (
    select t.venue_id, count(*)::int as n from private.tonight_declarations(v_city) t group by t.venue_id
  )
  select v.id, v.name, v.kind, 'hot'::text, (nb.going + nb.maybe) > 0
    from public.venues v
    left join real r on r.venue_id = v.id
    cross join lateral private.night_bot_counts(v.id, v_night) nb
   where v.city_id = v_city and v.is_active and private.spot_open_to(v.id, v_me)
     and coalesce(r.n, 0) + nb.going + nb.maybe >= 3
   order by coalesce(r.n, 0) + nb.going + nb.maybe desc, v.name limit 1;
end $$;
comment on function public.get_recommended_venue(text) is
  'Privacy: based only on the caller''s own search history, or on the busiest venue with at least 3 declarations (real + estimated presence, is_estimate).';
revoke all on function public.get_recommended_venue(text) from public, anon;
grant execute on function public.get_recommended_venue(text) to authenticated, service_role;
