begin;
\ir helpers/setup.psql
select plan(17);

-- Miro, Dec 2026 (item 9): a night "solo amici". A friends-only spot reaches only its author, the author's accepted
-- followers (no block, principle 6) and who declared it; the rest of the city never sees it.
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('gufo.verde') as pend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('lupo.nero') as blk \gset
select tests.follow(:'friend', :'a');
select tests.follow(:'pend', :'a', 'pending');
select tests.follow(:'blk', :'a');
insert into public.blocks (blocker_id, blocked_id) values (:'a', :'blk');

select has_column('public', 'venues', 'spot_audience', 'venues.spot_audience esiste');

select tests.authenticate_as(:'a');
select throws_ok($$ select * from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'tutti') $$, 'INVALID_ARGUMENT', 'pubblico sconosciuto rifiutato');
select venue_id as spot from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'friends') \gset
select is((select count(*)::int from get_city_map('milano', 'general') where venue_id = :'spot'), 1, 'l''autore vede il suo spot sulla mappa');
reset role;
select is((select spot_audience from venues where id = :'spot'), 'friends', 'lo spot è salvato come solo amici');

select tests.authenticate_as(:'friend');
select is((select count(*)::int from get_city_map('milano', 'friends') where venue_id = :'spot'), 1, 'un amico accettato lo vede nella mappa amici');
select lives_ok(format($$ select * from get_venue_detail(%L) $$, :'spot'), 'un amico accettato apre la scheda');
select lives_ok(format($$ select declare('maybe', %L) $$, :'spot'), 'un amico accettato può dichiararlo');
reset role;

select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_city_map('milano', 'general') where venue_id = :'spot'), 0, 'un estraneo non lo vede nella mappa generale');
select throws_ok(format($$ select * from get_venue_detail(%L) $$, :'spot'), 'NOT_FOUND', 'un estraneo non apre la scheda');
select throws_ok(format($$ select * from get_venue_stats(%L) $$, :'spot'), 'NOT_FOUND', 'un estraneo non legge le statistiche');
select throws_ok(format($$ select declare('going', %L) $$, :'spot'), 'VENUE_NOT_ACTIVE', 'un estraneo non può dichiararlo');
reset role;

select tests.authenticate_as(:'pend');
select is((select count(*)::int from get_city_map('milano', 'general') where venue_id = :'spot'), 0, 'una richiesta pending non sblocca nulla');
reset role;
select tests.authenticate_as(:'blk');
select throws_ok(format($$ select * from get_venue_detail(%L) $$, :'spot'), 'NOT_FOUND', 'chi è bloccato dall''autore non lo vede');
reset role;

-- the author switches to the whole city by declaring the same spot again
select tests.authenticate_as(:'a');
reset role;
update profiles set can_create_city_spots = true where id = :'a';
select tests.authenticate_as(:'a');
select lives_ok($$ select * from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'city') $$, 'stesso spot: l''autore cambia il pubblico');
reset role;
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_city_map('milano', 'general') where venue_id = :'spot'), 1, 'aperto alla città, lo vedono tutti');
reset role;

select is(private.spot_open_to(:'spot', :'stranger'), true, 'un locale o uno spot per la città è aperto a tutti');
select throws_ok($$ update venues set spot_audience = 'friends' where kind <> 'spot' and source = 'places' $$, '23514', null,
  'solo uno spot creato da un utente può essere solo amici');

select * from finish();
rollback;
