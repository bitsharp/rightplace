begin;
\ir helpers/setup.psql
select plan(3);

-- The Vibe Events cache is for the Edge Function only (service role): no client can read or write it.
select tests.create_user('lince.rosso') as me \gset
select tests.make_venue('Arena Club') as v \gset
insert into venue_vibe_events (venue_id, event) values (:'v', '{"title":"x"}');

select tests.authenticate_as(:'me');
select throws_ok('select * from venue_vibe_events', '42501', null, 'un utente non legge la cache');
select throws_ok(format('insert into venue_vibe_events (venue_id) values (%L)', :'v'), '42501', null,
  'un utente non scrive la cache');
reset role;

delete from venues where id = :'v';
select is((select count(*)::int from venue_vibe_events), 0, 'la cache se ne va con il locale');

select * from finish();
rollback;
