-- Miro, Dec 2026: "Limita la creazione della serata a tutta la città solo per @francesco.reale".
-- A flag on the profile, not the handle (a handle changes up to 5 times a week): set only with SQL by the owner,
-- never writable by clients. Everyone else creates "Solo amici" nights; the server refuses "city" without the flag.

alter table public.profiles add column can_create_city_spots boolean not null default false;
comment on column public.profiles.can_create_city_spots is
  'May create map nights open to the whole city (spot_audience = city). Set only with SQL by the owner; readable by the user on their own row, never writable by clients.';

-- the one person enabled today (no-op where the handle does not exist, e.g. a fresh database)
update public.profiles set can_create_city_spots = true where handle = 'francesco.reale';

drop function public.declare_at_spot(double precision, double precision, text, text, text);
-- default audience is now friends: the city is the exception
create function public.declare_at_spot(
  p_lat double precision, p_lng double precision, p_name text, p_intent text, p_audience text default 'friends'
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
  'p_audience = friends keeps it to the author''s accepted followers (principle 6); '
  'p_audience = city only for profiles with can_create_city_spots (CITY_SPOT_NOT_ALLOWED otherwise).';
revoke all on function public.declare_at_spot(double precision, double precision, text, text, text) from public, anon;
grant execute on function public.declare_at_spot(double precision, double precision, text, text, text) to authenticated, service_role;
