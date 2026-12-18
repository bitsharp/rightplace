begin;
\ir helpers/setup.psql
select plan(6);

-- Miro, Dec 2026: only enabled profiles (today @francesco.reale) create nights open to the whole city.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('francesco.reale') as fr \gset

select is((select can_create_city_spots from profiles where id = :'me'), false, 'di base nessuno può');

select tests.authenticate_as(:'me');
select throws_ok($$ select * from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'city') $$,
  'P0001', 'CITY_SPOT_NOT_ALLOWED', 'senza permesso una serata per tutta la città è rifiutata');
select lives_ok($$ select * from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going') $$,
  'senza scegliere il pubblico la serata è solo per amici');
reset role;
select is((select spot_audience from venues where name = 'Casa di Anna'), 'friends', 'ed è davvero solo per amici');

reset role;
update profiles set can_create_city_spots = true where id = :'fr';
select tests.authenticate_as(:'fr');
select lives_ok($$ select * from declare_at_spot(45.4700, 9.20, 'Festa in piazza', 'going', 'city') $$,
  'chi ha il permesso apre la serata a tutta la città');

reset role;
select ok(not has_column_privilege('authenticated', 'public.profiles', 'can_create_city_spots', 'update'),
  'nessun client può darsi il permesso');

select * from finish();
rollback;
