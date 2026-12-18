begin;
\ir helpers/setup.psql
select plan(36);

-- Prompt 27: likes on night-chat messages. Only members of a live room who see the author can like; who liked is
-- shown only if the viewer can see that person in the room (chat rule, prompt 19); the block always wins.
create function tests.room_of(p_venue uuid) returns uuid language sql as $$
  select r.id from public.chat_rooms r join public.nights n on n.id = r.night_id where n.venue_id = p_venue
$$;
create function tests.say(p_room uuid, p_user uuid, p_text text) returns uuid language sql as $$
  insert into public.chat_messages (room_id, user_id, kind, text, created_at) values (p_room, p_user, 'text', p_text, clock_timestamp()) returning id
$$;

select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as b \gset
select tests.create_user('gatto.blu') as c \gset
select tests.create_user('panda.rosa') as s \gset
select tests.create_user('orso.verde') as x \gset
select tests.create_user('lupo.nero') as bl \gset
select tests.make_venue('Locale chat') as v \gset
select tests.make_declaration(:'a', :'v');
select tests.make_declaration(:'b', :'v');
select tests.make_declaration(:'c', :'v');
select tests.make_declaration(:'s', :'v');
select tests.make_declaration(:'bl', :'v');
select tests.room_of(:'v') as room \gset
-- a and c are both linked to b (so they see each other through b while b is in the room); s is a stranger to all
select tests.follow(:'a', :'b');
select tests.follow(:'c', :'b');
select tests.follow(:'bl', :'a');
select tests.say(:'room', :'b', 'da b') as mb \gset
select tests.say(:'room', :'s', 'da s') as ms \gset
select tests.say(:'room', :'a', 'da a') as ma \gset

-- ================================================================ who can like
select tests.authenticate_as(:'a');
select is((select (like_count, liked_by_me)::text from set_chat_message_like(:'mb', true)), '(1,t)', 'like: un membro che vede l''autore lo mette');
select is((select (like_count, liked_by_me)::text from set_chat_message_like(:'mb', true)), '(1,t)', 'like: idempotente');
select throws_ok(format($$select set_chat_message_like(%L, true)$$, :'ms'), 'P0001', 'MESSAGE_NOT_FOUND', 'like: non su un messaggio di chi non vedo nella room');
select throws_ok(format($$select set_chat_message_like(%L, true)$$, gen_random_uuid()), 'P0001', 'MESSAGE_NOT_FOUND', 'like: messaggio inesistente');
reset role;
select tests.authenticate_as(:'x');
select throws_ok(format($$select set_chat_message_like(%L, true)$$, :'mb'), 'P0001', 'MESSAGE_NOT_FOUND', 'like: chi non è nella room non può');
select throws_ok(format($$select * from get_chat_message_likers(%L)$$, :'mb'), 'P0001', 'MESSAGE_NOT_FOUND', 'liker: chi non è nella room non legge chi ha messo like');
reset role;

-- ================================================================ notifications
select is((select count(*)::int from private.notification_queue where user_id = :'b' and kind = 'chat_like' and group_key = 'chatlike:' || :'room'), 1,
  'push: una riga all''autore del messaggio (anche se il like è ripetuto), gruppo per room');
select is((select category from private.notification_queue where kind = 'chat_like' limit 1), 'chat', 'push: categoria chat');
select is((select params::text !~ 'da b' from private.notification_queue where kind = 'chat_like' limit 1), true, 'push: nessun testo del messaggio');
select tests.authenticate_as(:'a');
select set_chat_message_like(:'ma', true);
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'a' and kind = 'chat_like'), 0, 'push: mai a se stessi');
update profiles set notification_prefs = notification_prefs || '{"chat": false}'::jsonb where id = :'b';
select tests.authenticate_as(:'c');
select set_chat_message_like(:'mb', true);
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'b' and kind = 'chat_like'), 1, 'push: preferenza chat spenta rispettata');
update profiles set notification_prefs = notification_prefs || '{"chat": true}'::jsonb where id = :'b';

-- ================================================================ reading
-- now() is frozen inside the test transaction: spread the likes in time so "most recent" means something
update chat_message_likes set created_at = now() - interval '1 hour' where message_id = :'mb' and user_id = :'a';
select tests.authenticate_as(:'a');
select is((select (like_count, liked_by_me)::text from get_room_messages(:'room') where message_id = :'mb'), '(2,t)', 'lettura: conteggio e liked_by_me');
select is((select (like_count, liked_by_me)::text from get_room_messages(:'room') where message_id = :'ma'), '(1,t)', 'lettura: anche sul proprio messaggio');
select is((select top_liker ->> 'handle' from get_room_messages(:'room') where message_id = :'mb'), 'gatto.blu', 'lettura: top_liker, nessun liker linked con me (c solo tramite b): il più recente');
reset role;
select tests.authenticate_as(:'b');
select is((select top_liker ->> 'handle' from get_room_messages(:'room') where message_id = :'mb'), 'gatto.blu', 'lettura: per l''autore, il like più recente tra quelli linked');
select is((select liked_by_me from get_room_messages(:'room') where message_id = :'mb'), false, 'lettura: liked_by_me falso per chi non ha messo like');
reset role;

-- likers: a sees c through b (b is declared in the room)
select tests.authenticate_as(:'a');
select is((select array_agg(handle order by created_at desc) from get_chat_message_likers(:'mb')), array['gatto.blu', 'lince.rosso'], 'liker: dal più recente, con handle');
select is((select count(*)::int from get_chat_message_likers(:'mb', null, 1)), 1, 'liker: rispetta il limite');
select is((select count(*)::int from get_chat_message_likers(:'mb', now() + interval '1 minute')), 2, 'liker: cursore p_before');
select is((select (follow_state, is_me)::text from get_chat_message_likers(:'mb') where handle = 'gatto.blu'), '(none,f)',
  'liker: porta il mio stato di follow verso la persona (per il tasto Segui)');
reset role;

-- RLS on the table (what Realtime evaluates): likes of people I can see in the room, on messages I can see
select tests.authenticate_as(:'a');
select is((select count(*)::int from chat_message_likes where message_id = :'mb'), 2, 'RLS: a vede i like di a e di c (c visibile tramite b)');
select is((select room_id from chat_message_likes where message_id = :'mb' and user_id = :'a'), :'room'::uuid, 'room_id copiato dal messaggio dal trigger');
select throws_ok(format($$insert into chat_message_likes (message_id, user_id) values (%L, %L)$$, :'mb', :'a'), '42501', null, 'RLS: nessuna scrittura diretta');
reset role;
select tests.authenticate_as(:'s');
select is((select count(*)::int from chat_message_likes), 0, 'RLS: un membro che non vede autore e liker non riceve nulla');
reset role;

-- b leaves the room: a no longer sees c, nor does c's like reach b
delete from declarations where user_id = :'b';
select tests.authenticate_as(:'a');
select is((select like_count from get_room_messages(:'room') where message_id = :'mb'), 1, 'visibilità: senza l''amico in comune nella room il like di c non conta per a');
select is((select array_agg(handle) from get_chat_message_likers(:'mb')), array['lince.rosso'], 'visibilità: né compare nell''elenco');
select is((select count(*)::int from chat_message_likes where message_id = :'mb'), 1, 'visibilità: né per la policy (Realtime)');
reset role;
select tests.authenticate_as(:'c');
select set_chat_message_like(:'mb', false);
select set_chat_message_like(:'mb', true);
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'b' and kind = 'chat_like'), 1, 'push: nulla a chi non è più nella room');
select tests.make_declaration(:'b', :'v');

-- blocks
insert into blocks (blocker_id, blocked_id) values (:'a', :'bl');
select tests.authenticate_as(:'bl');
select throws_ok(format($$select set_chat_message_like(%L, true)$$, :'ma'), 'P0001', 'MESSAGE_NOT_FOUND', 'blocco: il bloccato non mette like a chi lo ha bloccato');
reset role;
select tests.say(:'room', :'c', 'da c') as mc \gset
insert into chat_message_likes (message_id, user_id) values (:'mc', :'bl'), (:'mc', :'b');
select tests.authenticate_as(:'a');
select is((select like_count from get_room_messages(:'room') where message_id = :'mc'), 1, 'blocco: il like del bloccato non conta');
select is((select array_agg(handle) from get_chat_message_likers(:'mc')), array['volpe.viola'], 'blocco: né compare tra chi ha messo like');
reset role;

-- room expired: no likes any more
update chat_rooms set expires_at = now() - interval '1 minute' where id = :'room';
select tests.authenticate_as(:'a');
select throws_ok(format($$select set_chat_message_like(%L, false)$$, :'mb'), 'P0001', 'MESSAGE_NOT_FOUND', 'room scaduta: nessun like');
reset role;
select ok(not has_function_privilege('anon', 'set_chat_message_like(uuid, boolean)', 'execute')
      and not has_function_privilege('anon', 'get_chat_message_likers(uuid, timestamptz, int)', 'execute')
      and not has_function_privilege('anon', 'get_room_messages(uuid, timestamptz, int)', 'execute'), 'anon non esegue le RPC');

-- cascade: the likes die with the message / the room (2 days)
delete from chat_messages where id = :'mc';
select is((select count(*)::int from chat_message_likes where message_id = :'mc'), 0, 'cascade: con il messaggio spariscono i like');
delete from chat_rooms where id = :'room';
select is((select count(*)::int from chat_message_likes), 0, 'cascade: con la room (2 giorni) spariscono tutti i like');
select ok(exists (select 1 from pg_policies where tablename = 'chat_message_likes' and cmd = 'SELECT'), 'RLS: esiste la policy di lettura per Realtime');

select * from finish();
rollback;
