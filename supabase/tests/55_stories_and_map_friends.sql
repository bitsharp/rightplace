begin;
\ir helpers/setup.psql
select plan(7);

-- Miro, dic 2026: "non si vedono le nuove storie" e "non si vedono tutti gli amici che partecipano a una serata".
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as b \gset
select tests.create_user('gatto.blu') as c \gset
select tests.make_venue('Test Club') as v \gset
select tests.follow(:'me', :'b');
select tests.follow(:'me', :'c');

-- B e C hanno postato della stessa serata: stessa visible_from (fine serata), create in momenti diversi.
select tests.make_post(:'b', :'v', now() - interval '6 hours', now() + interval '6 days') as b_first \gset
select tests.make_post(:'c', :'v', now() - interval '6 hours', now() + interval '6 days') as c_post \gset
update posts set created_at = now() - interval '5 hours' where id = :'b_first';
update posts set created_at = now() - interval '3 hours' where id = :'c_post';

select tests.authenticate_as(:'me');
select is((select latest_post_at from get_stories() where user_id = :'b'), now() - interval '5 hours',
  'storie: dopo la fine della serata il momento della storia è quando il post è stato pubblicato');
select is((select array_agg(user_id order by ord) from (select user_id, row_number() over () as ord from get_stories()) s),
  array[:'c'::uuid, :'b'::uuid], 'storie: la più recente viene per prima');

reset role;
select tests.make_post(:'b', :'v', now() - interval '6 hours', now() + interval '6 days') as b_second \gset
update posts set created_at = now() - interval '1 hour' where id = :'b_second';
select tests.authenticate_as(:'me');
select is((select latest_post_at from get_stories() where user_id = :'b'), now() - interval '1 hour',
  'storie: un secondo post della stessa serata cambia il momento, così l''anello torna "nuovo"');

reset role;
-- Un post scritto durante la serata resta datato alla fine della serata: l'ora vera non trapela.
select tests.make_post(:'c', :'v', now() + interval '2 hours', now() + interval '7 days') as c_night \gset
update posts set visible_from = now() - interval '10 minutes', created_at = now() - interval '2 hours' where id = :'c_night';
select tests.authenticate_as(:'me');
select is((select latest_post_at from get_stories() where user_id = :'c'), now() - interval '10 minutes',
  'storie: un post scritto prima della fine della serata non rivela l''ora in cui è stato scritto');

-- Mappa amici: tutti gli amici che vanno, non solo i primi 5.
reset role;
select tests.make_venue('Locale affollato') as crowded \gset
create temp table crowd as select tests.create_user('amico.' || i) as id from generate_series(1, 8) i;
select tests.follow(:'me', id) from crowd;
select tests.make_declaration(id, :'crowded', 'going') from crowd;

select tests.authenticate_as(:'me');
create temp table friends_map as select * from get_city_map('milano', 'friends');
select is((select friends_count from friends_map where venue_id = :'crowded'), 8, 'mappa amici: conta 8 amici');
select is((select array_length(friends_going, 1) from friends_map where venue_id = :'crowded'), 8,
  'mappa amici: elenca tutti gli 8 handle, non solo i primi 5');
select is((select array_length(friends_going_ids, 1) from friends_map where venue_id = :'crowded'), 8,
  'mappa amici: e tutti gli 8 id, allineati agli handle');

select * from finish();
rollback;
