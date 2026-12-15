begin;
\ir helpers/setup.psql
select plan(15);

-- Miro, Dec 2026 (item 12): an optional banner photo for a night created on the map. Private bucket, path under the
-- author's own prefix, served only to who can see the spot (spot_open_to), removed with the spot (principle 5).
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.follow(:'friend', :'a');
select tests.make_venue('Locale normale') as v_normal \gset

select ok(exists (select 1 from storage.buckets where id = 'spot-banners' and not public), 'bucket spot-banners privato');
select has_column('public', 'venues', 'banner_path', 'venues.banner_path esiste');

select tests.authenticate_as(:'a');
select venue_id as spot from declare_at_spot(45.4642, 9.19, 'Casa di Anna', 'going', 'friends') \gset
select throws_ok(format($$ select set_spot_banner(%L, 'altro/00000000-0000-4000-8000-000000000001.jpg') $$, :'spot'),
  'INVALID_BANNER_PATH', 'il file deve stare sotto il mio prefisso');
select throws_ok(format($$ select set_spot_banner(%L, %L) $$, :'v_normal', :'a' || '/00000000-0000-4000-8000-000000000001.jpg'),
  'NOT_FOUND', 'solo uno spot creato da me');
select lives_ok(format($$ select set_spot_banner(%L, %L) $$, :'spot', :'a' || '/00000000-0000-4000-8000-000000000001.jpg'),
  'l''autore mette il banner');
select is((select banner_path from get_spot_banner_paths(array[:'spot'::uuid])), :'a' || '/00000000-0000-4000-8000-000000000001.jpg',
  'l''autore vede il proprio banner');
select lives_ok(format($$ select set_spot_banner(%L, %L) $$, :'spot', :'a' || '/00000000-0000-4000-8000-000000000002.jpg'),
  'l''autore cambia il banner');
reset role;
select is((select count(*)::int from private.storage_deletion_queue
            where bucket_id = 'spot-banners' and object_path = :'a' || '/00000000-0000-4000-8000-000000000001.jpg'), 1,
  'il banner precedente va in coda di cancellazione');

select tests.authenticate_as(:'friend');
select is((select count(*)::int from get_spot_banner_paths(array[:'spot'::uuid])), 1, 'un amico accettato vede il banner');
select throws_ok(format($$ select set_spot_banner(%L, %L) $$, :'spot', :'friend' || '/00000000-0000-4000-8000-000000000003.jpg'),
  'NOT_FOUND', 'solo l''autore cambia il banner');
reset role;
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_spot_banner_paths(array[:'spot'::uuid])), 0, 'uno spot solo amici non mostra il banner agli estranei');
reset role;

update venues set hidden_at = now() where id = :'spot';
select tests.authenticate_as(:'a');
select is((select count(*)::int from get_spot_banner_paths(array[:'spot'::uuid])), 0, 'uno spot nascosto dalla moderazione non mostra il banner');
select lives_ok(format($$ select set_spot_banner(%L, null) $$, :'spot'), 'l''autore può togliere il banner');
reset role;
update venues set banner_path = :'a' || '/00000000-0000-4000-8000-000000000004.jpg' where id = :'spot';
delete from declarations where night_id in (select id from nights where venue_id = :'spot');
delete from venues where id = :'spot';
select is((select count(*)::int from private.storage_deletion_queue
            where bucket_id = 'spot-banners' and object_path = :'a' || '/00000000-0000-4000-8000-000000000004.jpg'), 1,
  'cancellato lo spot, il file del banner va in coda di cancellazione');

select ok(not has_function_privilege('anon', 'public.get_spot_banner_paths(uuid[])', 'execute'), 'anon non legge i banner');

select * from finish();
rollback;
