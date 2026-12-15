begin;
\ir helpers/setup.psql
select plan(13);

-- Miro, Dec 2026: see the followers and the following of a friend. Principle 6: the lists of A open only to A and to
-- people A accepted; a pending request, a stranger and a block see nothing. Rows carry public identity only.
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as me \gset
select tests.create_user('gatto.blu') as c \gset
select tests.create_user('panda.rosa') as d \gset
select tests.create_user('orso.verde') as stranger \gset
select tests.create_user('lupo.nero') as pend \gset
select tests.create_user('tasso.giallo') as blk \gset
select tests.follow(:'me', :'a');            -- me follows a (accepted): may see a's lists
select tests.follow(:'c', :'a');             -- c follows a
select tests.follow(:'a', :'d');             -- a follows d
select tests.follow(:'blk', :'a');           -- blk follows a, but blk and me blocked each other
select tests.follow(:'pend', :'a', 'pending');
insert into public.blocks (blocker_id, blocked_id) values (:'me', :'blk');
select tests.follow(:'me', :'c', 'pending'); -- my own pending request toward c

select tests.authenticate_as(:'me');
select is((select array_agg(handle order by handle) from get_user_connections(:'a', 'followers')),
  array['gatto.blu', 'volpe.viola'], 'followers di a: solo accettati, senza pending né chi ho bloccato');
select is((select array_agg(handle order by handle) from get_user_connections(:'a', 'following')),
  array['panda.rosa'], 'seguiti di a');
select is((select follow_state from get_user_connections(:'a', 'followers') where handle = 'gatto.blu'), 'pending',
  'per ogni persona il mio stato di follow (qui una richiesta in attesa)');
select is((select is_me from get_user_connections(:'a', 'followers') where handle = 'volpe.viola'), true,
  'la mia riga è marcata come mia');
select ok(not exists (select 1 from pg_proc p where p.proname = 'get_user_connections'
                      and ('birth_date' = any (p.proargnames) or 'email' = any (p.proargnames))),
  'mai età esatta o email: solo identità pubblica');
select is((select count(*)::int from get_user_connections(:'me', 'followers')), 0, 'le mie liste le vedo sempre (qui vuota)');
reset role;

select tests.authenticate_as(:'stranger');
select throws_ok(format($$select * from get_user_connections(%L, 'followers')$$, :'a'), 'P0001', 'NOT_FOUND', 'un estraneo non vede le liste');
reset role;
select tests.authenticate_as(:'pend');
select throws_ok(format($$select * from get_user_connections(%L, 'following')$$, :'a'), 'P0001', 'NOT_FOUND', 'una richiesta pending non sblocca nulla');
reset role;
select tests.authenticate_as(:'a');
select throws_ok(format($$select * from get_user_connections(%L, 'followers')$$, :'me'), 'P0001', 'NOT_FOUND',
  'essere seguiti da qualcuno non apre le sue liste: serve seguirlo');
select throws_ok(format($$select * from get_user_connections(%L, 'friends')$$, :'a'), 'P0001', 'INVALID_ARGUMENT', 'lista sconosciuta');
reset role;
update public.follows set status = 'accepted' where follower_id = :'pend' and followee_id = :'a';
select tests.authenticate_as(:'pend');
select lives_ok(format($$select * from get_user_connections(%L, 'following')$$, :'a'), 'accettata la richiesta, le liste si aprono');
reset role;
delete from public.follows where follower_id = :'pend' and followee_id = :'a';
select tests.authenticate_as(:'pend');
select throws_ok(format($$select * from get_user_connections(%L, 'following')$$, :'a'), 'P0001', 'NOT_FOUND', 'rimosso il follower, si richiudono subito');
reset role;

select ok(not has_function_privilege('anon', 'public.get_user_connections(uuid, text)', 'execute'), 'anon non la esegue');

select * from finish();
rollback;
