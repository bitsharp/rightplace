-- The Xceed actor leaves venue coordinates empty unless it opens every event page (getEventDetails), but it always
-- returns the city slug. import_external_events now falls back to that slug when the coordinates do not give a city;
-- the city must still exist and be active, so nothing outside Milano / Las Palmas is ever stored.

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
                                           lng double precision, city_slug text)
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
  'Privacy: service_role only; stores public event data (Xceed via Apify, accepted risk) of active cities (found by '
  'coordinates, else by city slug), no personal data, no image copy (only https links).';
