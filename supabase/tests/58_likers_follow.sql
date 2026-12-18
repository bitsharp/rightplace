begin;
\ir helpers/setup.psql
select plan(18);

-- Dic 2026: "Piace a" come Instagram. Chi vede il post vede chi ha messo like (sono follower accettati dell'autore,
-- già visibili con get_user_connections) e da lì può seguirli; il feed porta un top_liker per la riga
-- "Piace a @x e altri N". Principi 1 e 6: solo identità pubblica, stato del MIO follow, mai attraverso un blocco.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as fa \gset
select tests.create_user('gatto.blu') as fb \gset
select tests.create_user('panda.rosa', 30, 'male') as fc \gset
select tests.create_user('orso.verde') as stranger \gset
select tests.create_user('lupo.nero') as pend \gset
select tests.make_venue('Locale like') as v \gset
select tests.follow(:'fa', :'me');
select tests.follow(:'fb', :'me');
select tests.follow(:'fc', :'me');
select tests.follow(:'pend', :'me', 'pending');
select tests.follow(:'me', :'fa');
-- fa segue fc, ha una richiesta pending verso fb; fb segue fa
select tests.follow(:'fa', :'fc');
select tests.follow(:'fa', :'fb', 'pending');
select tests.follow(:'fb', :'fa');
select tests.make_post(:'me', :'v', now() - interval '1 hour', now() + interval '7 days') as mine \gset
select tests.make_post(:'me', :'v', now() - interval '1 hour', now() + interval '7 days') as lonely \gset
insert into post_likes (post_id, user_id, created_at) values
  (:'mine', :'fa', now() - interval '3 hours'), (:'mine', :'fb', now() - interval '2 hours'),
  (:'mine', :'fc', now() - interval '1 hour'), (:'lonely', :'fa', now());

-- ---------------------------------------------------------------- get_post_likers: chi vede il post
select tests.authenticate_as(:'fa');
select is((select count(*)::int from get_post_likers(:'mine')), 3, 'likers: un follower accettato vede chi ha messo like');
select is((select array_agg(handle) from get_post_likers(:'mine')), array['panda.rosa', 'gatto.blu', 'volpe.viola'],
  'likers: prima chi seguo, poi gli altri dal più recente (io compreso)');
select is((select follow_state from get_post_likers(:'mine') where user_id = :'fc'), 'accepted', 'likers: follow_state accettato');
select is((select follow_state from get_post_likers(:'mine') where user_id = :'fb'), 'pending', 'likers: follow_state pending');
select is((select follows_me from get_post_likers(:'mine') where user_id = :'fb'), true, 'likers: follows_me');
select is((select is_me from get_post_likers(:'mine') where user_id = :'fa'), true, 'likers: la mia riga è segnata');
select is((select (age_band, gender, is_creator)::text from get_post_likers(:'mine') where user_id = :'fc'), '(25-34,male,f)',
  'likers: solo identità pubblica (fascia, genere, creator)');
reset role;

select tests.authenticate_as(:'fb');
select is((select follow_state from get_post_likers(:'mine') where user_id = :'fc'), 'none', 'likers: chi non seguo ha stato none');
reset role;

select tests.authenticate_as(:'stranger');
select throws_ok(format($$select * from get_post_likers(%L)$$, :'mine'), 'NOT_FOUND', 'likers: uno sconosciuto riceve NOT_FOUND');
reset role;
select tests.authenticate_as(:'pend');
select throws_ok(format($$select * from get_post_likers(%L)$$, :'mine'), 'NOT_FOUND', 'likers: una richiesta pending non sblocca');
reset role;

-- blocco tra chi guarda e chi ha messo like
insert into blocks (blocker_id, blocked_id) values (:'fc', :'fb');
select tests.authenticate_as(:'fb');
select is((select count(*)::int from get_post_likers(:'mine') where user_id = :'fc'), 0, 'likers: il blocco nasconde la persona');

-- ---------------------------------------------------------------- top_liker nel feed
select is((select top_liker->>'handle' from get_feed() where post_id = :'mine'), 'volpe.viola',
  'feed: top_liker preferisce chi seguo (fb segue fa)');
select is((select top_liker ? 'user_id' from get_feed() where post_id = :'mine'), true, 'feed: top_liker porta user_id');
select is((select top_liker from get_post(:'mine')), (select top_liker from get_feed() where post_id = :'mine'),
  'get_post: stesso top_liker del feed');
reset role;

select tests.authenticate_as(:'fa');
select is((select top_liker->>'handle' from get_feed() where post_id = :'mine'), 'panda.rosa',
  'feed: top_liker non sono mai io; tra chi seguo il più recente');
select is((select top_liker from get_feed() where post_id = :'lonely'), null::jsonb,
  'feed: se il like è solo mio top_liker è null (la UI dice "Piace a te")');
reset role;

select tests.authenticate_as(:'fb');
select is((select top_liker->>'handle' from get_feed() where post_id = :'lonely'), 'volpe.viola', 'feed: top_liker su un altro post');
reset role;

select ok(not has_function_privilege('anon', 'get_post_likers(uuid, int)', 'execute')
      and not has_function_privilege('anon', 'get_chat_message_likers(uuid, timestamptz, int)', 'execute')
      and not has_function_privilege('anon', 'get_feed(timestamptz, uuid, int)', 'execute'), 'anon non esegue le RPC');

select * from finish();
rollback;
