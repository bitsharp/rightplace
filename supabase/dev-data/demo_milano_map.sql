-- DEV ONLY: many fake "tonight" declarations on real Milano venues, so the general map shows hot spots of every band
-- (3–10, 10–20, 20–30, 30–50) plus a few venues below k=3 (declared, but no numbers). Declaratively fake:
-- emails demo-mappa-N@demo.rightplace.invalid (no password), handles demo.mappaN. Never part of migrations or seed.sql.
-- Declarations expire at the end of the night, so this file also installs a pg_cron job that re-seeds every morning.
-- Run (once; re-run to change the data):   npx supabase db query --linked -f supabase/dev-data/demo_milano_map.sql
-- Clean (also removes the cron job and the function): npx supabase db query --linked -f supabase/dev-data/demo_cleanup.sql

create or replace function private.dev_seed_milano_map() returns void
language plpgsql as $fn$
declare
  -- going+maybe people per venue, most popular first; the last three stay under k=3
  v_targets int[] := array[45, 34, 26, 22, 17, 14, 12, 10, 9, 8, 7, 6, 5, 5, 4, 4, 3, 3, 2, 2, 1];
  v_city uuid;
  v_venues uuid[];
  v_venue uuid;
  v_night uuid;
  v_user uuid;
  v_real uuid;
  n int := 0;
  v_slot int;
  j int;
begin
  delete from auth.users where email like 'demo-mappa-%@demo.rightplace.invalid'; -- yesterday's fakes (cascades)
  select id into v_city from public.cities where slug = 'milano';
  select array_agg(id order by md5(id::text)) into v_venues from (
    select id from public.venues
     where city_id = v_city and is_active and google_place_id not like 'demo-%' and kind in ('club', 'bar', 'live', 'rooftop')
     order by md5(id::text) limit array_length(v_targets, 1)) t;
  if coalesce(array_length(v_venues, 1), 0) < array_length(v_targets, 1) then
    raise exception 'fewer than % real Milano venues (run venues:sync first)', array_length(v_targets, 1);
  end if;

  select u.id into v_real from auth.users u where u.email not like '%@demo.rightplace.invalid' order by u.created_at limit 1;

  for v_slot in 1..array_length(v_targets, 1) loop
    v_venue := v_venues[v_slot];
    v_night := private.ensure_night(v_venue, public.current_night_date(v_city));
    for j in 1..v_targets[v_slot] loop
      n := n + 1;
      v_user := gen_random_uuid();
      insert into auth.users (id, email) values (v_user, 'demo-mappa-' || n || '@demo.rightplace.invalid');
      update public.profiles
         set handle = 'demo.mappa' || n,
             birth_date = (current_date - make_interval(years => 18 + (n * 7) % 30) - interval '30 days')::date,
             gender = case when n % 7 = 0 then 'other' when n % 2 = 0 then 'female' else 'male' end,
             city_id = v_city
       where id = v_user;
      insert into public.declarations (user_id, night_id, intent)
      values (v_user, v_night, case when n % 4 = 0 then 'maybe' else 'going' end);

      -- The real account follows the first person of the busiest venues (accepted): the friends map has content too.
      if v_real is not null and j = 1 and v_slot <= 6 then
        insert into public.follows (follower_id, followee_id) values (v_real, v_user);
        update public.follows set status = 'accepted' where follower_id = v_real and followee_id = v_user;
      end if;
    end loop;
  end loop;
  raise notice '% fake declarations on % Milano venues', n, array_length(v_targets, 1);
end $fn$;

comment on function private.dev_seed_milano_map() is 'DEV ONLY: fake Milano declarations; never ship to production.';
revoke all on function private.dev_seed_milano_map() from public, anon, authenticated;

-- 05:30 UTC = 06:30/07:30 in Rome: after the night rolls over at 06:00 local time.
select cron.schedule('dev-seed-milano-map', '30 5 * * *', 'select private.dev_seed_milano_map()');
select private.dev_seed_milano_map();
