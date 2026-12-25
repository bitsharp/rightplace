begin;
\ir helpers/setup.psql
select plan(12);

update venues set is_active = false;
select tests.make_venue('Mai chiesta') as v_new \gset
select tests.make_venue('Link vecchio') as v_old \gset
select tests.make_venue('Link fresco') as v_fresh \gset
select tests.make_venue('Senza foto') as v_none \gset
select tests.make_venue('Spento') as v_off \gset
select tests.make_venue('Punto', 'spot') as v_spot \gset
select tests.make_venue('Demo') as v_demo \gset
update venues set google_place_id = 'demo-photo-test' where id = :'v_demo';
update venues set is_active = false where id = :'v_off';
update venues set photo_url = 'https://lh3.googleusercontent.com/p/x', photo_fetched_at = now() - interval '35 days'
 where id = :'v_old';
update venues set photo_url = 'https://lh3.googleusercontent.com/p/y', photo_fetched_at = now() - interval '9 days'
 where id = :'v_fresh';
update venues set photo_checked_at = now() - interval '9 days' where id = :'v_none';

create function tests.claimed(p_limit int default 200) returns text[] language sql as $$
  select coalesce(array_agg(v.name order by v.name), '{}')
    from public.claim_venue_photos(p_limit) as p(id) join public.venues v on v.google_place_id = p.id
$$;

update private.feature_flags set enabled = false where name = 'venue_photo_apify';
select is(tests.claimed(), '{}'::text[], 'flag spento: nessuna foto da chiedere');
select is((select photo_checked_at from venues where id = :'v_old'), null, 'e nessun locale segnato');
update private.feature_flags set enabled = true where name = 'venue_photo_apify';

select is(tests.claimed(1), array['Link vecchio'], 'prima i locali che hanno perso la foto');
select is(tests.claimed(), array['Mai chiesta'],
  'poi quelli mai chiesti; mai foto fresche, spenti, spot, demo o chiesti da poco');
select is(tests.claimed(), '{}'::text[], 'un locale appena chiesto non si chiede due volte');

update venues set photo_checked_at = now() - interval '4 days' where id in (:'v_old', :'v_new');
select is(tests.claimed(), array['Link vecchio'], 'dopo una run fallita il link vecchio si richiede dopo 3 giorni');
update venues set photo_checked_at = now() - interval '11 days' where id = :'v_none';
select is(tests.claimed(), array['Senza foto'], 'un locale senza foto si richiede dopo 10 giorni');

select tests.create_user('lince.rosso') as u \gset
select tests.authenticate_as(:'u');
select throws_ok($$ select * from public.claim_venue_photos() $$, '42501', null, 'un utente non può chiedere le foto');
select throws_ok($$ select photo_checked_at from public.venues $$, '42501', null, 'né leggere quando sono state chieste');
reset role;
select ok(not has_function_privilege('anon', 'public.claim_venue_photos(int)', 'execute'), 'anon escluso');
select ok(has_function_privilege('service_role', 'public.claim_venue_photos(int)', 'execute'), 'service_role ammesso');

set local role service_role;
select lives_ok($$ select * from public.claim_venue_photos(5) $$, 'service_role la esegue davvero');
reset role;

select * from finish();
rollback;
