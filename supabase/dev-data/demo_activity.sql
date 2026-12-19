-- DEV ONLY: fake users and "tonight" declarations to see hot spots on the map. Declaratively fake:
-- emails @demo.rightplace.invalid (no password, nobody can sign in), handles demo.milano1, demo.palmas1…
-- Never part of migrations or seed.sql. Re-run it every evening: declarations expire at the end of the night.
-- Run:   npx supabase db query --linked -f supabase/dev-data/demo_activity.sql
-- Clean: npx supabase db query --linked -f supabase/dev-data/demo_cleanup.sql

delete from auth.users where email like '%@demo.rightplace.invalid'; -- cascades to profiles, declarations, follows

do $$
declare
  v_city record;
  v_user uuid;
  v_venue uuid;
  v_venues uuid[];
  v_night uuid;
  v_real uuid;
  i int;
begin
  for v_city in
    select * from (values ('milano', 'milano'), ('las-palmas', 'palmas')) as c(slug, prefix)
  loop
    -- Three real, active venues of the city: the first gets 5 going (+1 maybe), the second 3, the third only 1.
    select array_agg(id order by name) into v_venues from (
      select v.id, v.name from public.venues v join public.cities c on c.id = v.city_id
       where c.slug = v_city.slug and v.is_active and v.google_place_id not like 'demo-%' and v.kind in ('club', 'bar')
       order by v.name limit 3) t;
    if coalesce(array_length(v_venues, 1), 0) < 3 then
      raise notice 'skip %: fewer than 3 real venues (run venues:sync first)', v_city.slug;
      continue;
    end if;

    for i in 1..10 loop
      v_user := gen_random_uuid();
      insert into auth.users (id, email) values (v_user, 'demo-' || v_city.prefix || i || '@demo.rightplace.invalid');
      update public.profiles
         set handle = 'demo.' || v_city.prefix || i,
             birth_date = (current_date - make_interval(years => 19 + (i * 3) % 22) - interval '30 days')::date,
             gender = case when i % 3 = 0 then 'other' when i % 2 = 0 then 'female' else 'male' end,
             city_id = (select id from public.cities where slug = v_city.slug)
       where id = v_user;

      v_venue := case when i <= 6 then v_venues[1] when i <= 9 then v_venues[2] else v_venues[3] end;
      v_night := private.ensure_night(v_venue, public.current_night_date((select city_id from public.venues where id = v_venue)));
      insert into public.declarations (user_id, night_id, intent)
      values (v_user, v_night, case when i = 6 then 'maybe' else 'going' end);

      -- The real account follows a few of them (accepted), so the "friends" map has something to show.
      if i in (1, 7, 10) then
        select u.id into v_real from auth.users u where u.email not like '%@demo.rightplace.invalid' limit 1;
        if v_real is not null then
          insert into public.follows (follower_id, followee_id) values (v_real, v_user);
          update public.follows set status = 'accepted' where follower_id = v_real and followee_id = v_user;
        end if;
      end if;
    end loop;
  end loop;
end $$;

-- Day-after feed (prompt 11): a caption-only post from the three followed demo users of each city, already
-- visible (visible_from pushed into the past, as docs/posts-feed.md does by hand), plus likes and comments from
-- the other demo users. No photos: nothing to host.
do $$
declare
  v_post uuid;
  v_author record;
  v_other uuid;
begin
  for v_author in
    select p.id, p.handle from public.profiles p
     where p.handle ~ '^demo\.(milano|palmas)(1|7|10)$'
  loop
    insert into public.posts (user_id, night_id, caption)
    select d.user_id, d.night_id, 'Serata di prova di ' || v_author.handle || ' (dato finto)'
      from public.declarations d where d.user_id = v_author.id and d.night_id is not null
    returning id into v_post;

    update public.posts set visible_from = now() - interval '1 hour', expires_at = now() + interval '7 days'
     where id = v_post;

    for v_other in
      select p.id from public.profiles p
       where p.handle like 'demo.%' and p.id <> v_author.id and left(p.handle, 10) = left(v_author.handle, 10)
       order by p.handle limit 3
    loop
      insert into public.post_likes (post_id, user_id) values (v_post, v_other) on conflict do nothing;
    end loop;
    insert into public.post_comments (post_id, user_id, text)
    select v_post, p.id, 'Commento finto di ' || p.handle
      from public.profiles p
     where p.handle like 'demo.%' and p.id <> v_author.id and left(p.handle, 10) = left(v_author.handle, 10)
     order by p.handle limit 2;
  end loop;
end $$;
