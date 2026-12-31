begin;
\ir helpers/setup.psql
select plan(20);

-- Luca, Dec 31 2026: optional start and end time of a night created on the map (city wall clock, one night long).
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('gufo.verde') as plain \gset
select tests.follow(:'friend', :'a');

-- ------------------------------------------------------------ the rule, with a fixed clock (local time of the city)
select is(private.valid_spot_hours(null, null, '20:00'), true, 'senza orari va bene');
select is(private.valid_spot_hours('21:00', null, '20:00'), true, 'solo inizio');
select is(private.valid_spot_hours(null, '23:00', '20:00'), true, 'solo fine');
select is(private.valid_spot_hours('22:00', '02:00', '20:00'), true, 'la fine può cadere dopo mezzanotte');
select is(private.valid_spot_hours('22:00', '06:00', '20:00'), true, 'la fine può essere alle 06:00, fine della night');
select is(private.valid_spot_hours('22:00', '22:00', '20:00'), false, 'fine uguale all''inizio rifiutata');
select is(private.valid_spot_hours('01:00', '23:00', '20:00'), false, 'fine prima dell''inizio rifiutata');
select is(private.valid_spot_hours('22:00', '07:00', '20:00'), false, 'oltre le 06:00 è un''altra night');
select is(private.valid_spot_hours('20:00', '22:00', '23:00'), false, 'una fine già passata è rifiutata');
select is(private.valid_spot_hours('20:00', '02:00', '23:00'), true, 'una serata già iniziata va bene');

-- ------------------------------------------------------------ declare_at_spot
select tests.authenticate_as(:'a');
select throws_ok($$ select * from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'friends', '22:00', '22:00') $$,
  'P0001', 'INVALID_SPOT_HOURS', 'il server rifiuta orari impossibili');
select venue_id as spot from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'friends', '05:30', '06:00') \gset
select results_eq(format($$ select spot_starts_at, spot_ends_at from get_venue_detail(%L) $$, :'spot'),
  $$ values ('05:30'::text, '06:00'::text) $$, 'la scheda riporta gli orari');
reset role;

select tests.authenticate_as(:'friend');
select results_eq(format($$ select spot_starts_at, spot_ends_at from get_city_map('milano', 'friends') where venue_id = %L $$, :'spot'),
  $$ values ('05:30'::text, '06:00'::text) $$, 'un amico li vede sulla mappa');
reset role;
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_city_map('milano', 'general') where venue_id = :'spot'), 0,
  'un estraneo non vede né lo spot né gli orari');
reset role;

select tests.authenticate_as(:'a');
select is((select venue_id from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'maybe', 'friends', '05:00')), :'spot'::uuid,
  'ridichiarando lo stesso spot lo si riusa');
select results_eq(format($$ select spot_starts_at, spot_ends_at from get_venue_detail(%L) $$, :'spot'),
  $$ values ('05:00'::text, null::text) $$, 'e gli orari sono quelli nuovi');
reset role;

select tests.authenticate_as(:'plain');
select venue_id as bare from declare_at_spot(45.4700, 9.20, 'Senza orari', 'going') \gset
select results_eq(format($$ select spot_starts_at, spot_ends_at from get_venue_detail(%L) $$, :'bare'),
  $$ values (null::text, null::text) $$, 'gli orari sono facoltativi (anche per le app non aggiornate)');
reset role;

select throws_ok($$ update venues set spot_starts_at = '20:00' where source = 'places' $$, '23514', null,
  'un locale non ha orari di serata');
select ok(not has_function_privilege('anon', 'public.declare_at_spot(double precision, double precision, text, text, text, time, time)', 'execute'),
  'anon non crea serate');
select ok(not has_function_privilege('authenticated', 'private.valid_spot_hours(time, time, time)', 'execute'),
  'la regola interna non è chiamabile dai client');

select * from finish();
rollback;
