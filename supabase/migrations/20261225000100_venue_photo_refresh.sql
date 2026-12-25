-- Dec 25 2026: the Google image links saved by `typical:apify` stop working after a few weeks, and the script only ran
-- by hand, so every cover fell back to the illustration. The daily Apify webhook now also refreshes them: the Edge
-- Function external-events-apify claims the venues due here and starts the actor, venue-photos-apify saves the result
-- with import_venue_photos_apify. Same accepted risk and same kill switch (venue_photo_apify): only the link is stored.

alter table public.venues add column photo_checked_at timestamptz;
comment on column public.venues.photo_checked_at is
  'Last time the cover photo was asked to Apify, found or not. Not readable by clients.';

create function public.claim_venue_photos(p_limit int default 200) returns setof text
language sql security definer set search_path = public as $$
  with due as (
    select v.id
      from public.venues v
      join public.cities c on c.id = v.city_id and c.is_active
     where private.feature_enabled('venue_photo_apify')
       and v.is_active and v.kind <> 'spot'
       and v.google_place_id !~ '^(demo-|spot:)'
       and (v.photo_fetched_at is null or v.photo_fetched_at < now() - interval '10 days')
       -- An old link is retried after 3 days (a failed run); a venue without any photo only after 10 (cost).
       and (v.photo_checked_at is null
            or v.photo_checked_at < now() - case when v.photo_url is null then interval '10 days'
                                                 else interval '3 days' end)
     order by (v.photo_url is null), v.photo_checked_at nulls first, v.photo_fetched_at, v.id
     limit least(greatest(coalesce(p_limit, 200), 1), 200)
     for update of v skip locked
  )
  update public.venues v set photo_checked_at = now()
    from due where v.id = due.id
  returning v.google_place_id
$$;
comment on function public.claim_venue_photos(int) is
  'Privacy: service_role only; Google place ids of catalog venues whose cover photo link is missing or older than 10 days, marked as asked; no personal data. Empty while the flag venue_photo_apify is off.';
revoke all on function public.claim_venue_photos(int) from public, anon, authenticated;
grant execute on function public.claim_venue_photos(int) to service_role;
