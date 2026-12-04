begin;
\ir helpers/setup.psql
select plan(49);

-- Prompt 28 block B: reply to a message in a night chat and in a DM. Same room/thread only, quote shown only if the
-- reader may see the quoted message, the quote never carries a photo path, pushes without text.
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
select tests.create_user('lupo.nero') as bl \gset
select tests.make_venue('Locale uno') as v \gset
select tests.make_venue('Locale due') as v2 \gset
select tests.make_declaration(:'a', :'v');
select tests.make_declaration(:'b', :'v');
select tests.make_declaration(:'c', :'v');
select tests.make_declaration(:'s', :'v');
select tests.make_declaration(:'bl', :'v');
select tests.make_declaration(:'a', :'v2');
select tests.room_of(:'v') as room \gset
select tests.room_of(:'v2') as room2 \gset
select tests.follow(:'a', :'b');
select tests.follow(:'c', :'b');
select tests.follow(:'bl', :'a');
select tests.say(:'room', :'b', 'Messaggio di b che è lungo ' || repeat('z', 100)) as mb \gset
select tests.say(:'room', :'s', 'da s') as ms \gset
select tests.say(:'room2', :'a', 'altra room') as mo \gset
select tests.say(:'room', :'a', 'da a') as ma \gset
insert into public.chat_messages (room_id, user_id, kind, photo_path) values (:'room', :'b', 'photo', :'b' || '/00000000-0000-0000-0000-000000000001.jpg');
select id as mp from public.chat_messages where kind = 'photo' and user_id = :'b' \gset

-- ================================================================ structure
select has_column('public', 'chat_messages', 'reply_to_id', 'chat_messages.reply_to_id');
select has_column('public', 'dm_messages', 'reply_to_id', 'dm_messages.reply_to_id');
select ok(not has_function_privilege('anon', 'public.send_chat_message(uuid, text, text, uuid)', 'execute')
      and not has_function_privilege('anon', 'public.send_dm(uuid, text, uuid)', 'execute'), 'anon non esegue i nuovi invii');
select ok(not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                       where n.nspname = 'public' and p.proname in ('send_chat_message', 'send_dm') and p.pronargs < 4 and p.proname = 'send_chat_message'),
  'la vecchia firma di send_chat_message è sparita');

-- ================================================================ sending in a night chat
select tests.authenticate_as(:'a');
select ok((select message_id is not null from send_chat_message(:'room', 'risposta a b', null, :'mb')), 'chat: risposta a un messaggio visibile');
select ok((select message_id is not null from send_chat_message(:'room', 'senza risposta')), 'chat: l''invio senza risposta funziona (retrocompatibile)');
select throws_ok(format($$select send_chat_message(%L, 'x', null, %L)$$, :'room', :'mo'), 'P0001', 'INVALID_REPLY', 'chat: non si risponde a un messaggio di un''altra room');
select throws_ok(format($$select send_chat_message(%L, 'x', null, %L)$$, :'room', :'ms'), 'P0001', 'INVALID_REPLY', 'chat: non si risponde a chi non vedo');
select throws_ok(format($$select send_chat_message(%L, 'x', null, %L)$$, :'room', gen_random_uuid()), 'P0001', 'INVALID_REPLY', 'chat: messaggio inesistente');
select ok((select message_id is not null from send_chat_message(:'room', 'a me stesso', null, :'ma')), 'chat: si può rispondere a un proprio messaggio');
reset role;
select throws_ok(format($$insert into public.chat_messages (room_id, user_id, kind, text, reply_to_id) values (%L, %L, 'text', 'x', %L)$$, :'room', :'a', :'mo'),
  'P0001', 'INVALID_REPLY', 'trigger: nessuna scrittura può incrociare le room');

-- ================================================================ reading in a night chat
select tests.authenticate_as(:'a');
select is((select reply_to ->> 'author_handle' from get_room_messages(:'room') where text = 'risposta a b'), 'volpe.viola', 'lettura: handle dell''autore citato');
select is((select reply_to ->> 'kind' from get_room_messages(:'room') where text = 'risposta a b'), 'text', 'lettura: tipo del messaggio citato');
select is((select length(reply_to ->> 'snippet') from get_room_messages(:'room') where text = 'risposta a b'), 80, 'lettura: snippet di 80 caratteri');
select is((select reply_to ->> 'id' from get_room_messages(:'room') where text = 'risposta a b'), :'mb', 'lettura: id del messaggio citato');
select is((select reply_to from get_room_messages(:'room') where text = 'senza risposta'), null, 'lettura: nessuna citazione se non è una risposta');
reset role;
-- a reply to a photo
select tests.authenticate_as(:'a');
select send_chat_message(:'room', 'bella foto', null, :'mp');
select is((select (reply_to ->> 'kind') || '/' || coalesce(reply_to ->> 'snippet', 'null') from get_room_messages(:'room') where text = 'bella foto'), 'photo/null', 'lettura: la citazione di una foto non ha testo');
select is((select reply_to::text !~ 'photo_path|jpg' from get_room_messages(:'room') where text = 'bella foto'), true, 'lettura: mai il path della foto citata');
reset role;
-- c sees b (linked) and a through b: reads a's reply; s sees neither a nor b
select tests.authenticate_as(:'c');
select is((select reply_to ->> 'author_handle' from get_room_messages(:'room') where text = 'risposta a b'), 'volpe.viola', 'lettura: c vede sia la risposta sia il citato');
reset role;
-- b leaves the room: c no longer sees a, so a's reply disappears; build one where the viewer sees the reply but not the quote
select tests.follow(:'c', :'a');
select tests.authenticate_as(:'c');
select ok((select count(*) from get_room_messages(:'room') where text = 'risposta a b') = 1, 'lettura: c (ora linked con a) vede la risposta');
reset role;
delete from public.follows where followee_id = :'b';
select tests.authenticate_as(:'c');
select is((select reply_to::text from get_room_messages(:'room') where text = 'risposta a b'), jsonb_build_object('id', :'mb', 'unavailable', true)::text, 'lettura: se non vedo l''autore citato, solo {id, unavailable}');
select is((select reply_to::text !~ 'volpe|lungo' from get_room_messages(:'room') where text = 'risposta a b'), true, 'lettura: nessun handle né testo del citato non visibile');
reset role;
-- block always wins
insert into public.blocks (blocker_id, blocked_id) values (:'c', :'b');
select tests.authenticate_as(:'c');
select is((select reply_to ->> 'unavailable' from get_room_messages(:'room') where text = 'risposta a b'), 'true', 'blocco: la citazione non è disponibile');
reset role;
-- deleting the quoted message
delete from public.chat_messages where id = :'mb';
select is((select reply_to_id from public.chat_messages where text = 'risposta a b'), null, 'on delete set null: il riferimento cade');
select tests.authenticate_as(:'a');
select is((select reply_to ->> 'unavailable' from get_room_messages(:'room') where text = 'risposta a b'), 'true', 'dopo la cancellazione: "non disponibile"');
select is((select reply_to ->> 'id' from get_room_messages(:'room') where text = 'risposta a b'), null, 'dopo la cancellazione: nessun id');
reset role;

-- ================================================================ push in a night chat
delete from private.notification_queue;
select tests.follow(:'a', :'b');
select tests.say(:'room', :'a', 'da a due') as ma2 \gset
select tests.authenticate_as(:'b');
select send_chat_message(:'room', 'risposta di b', null, :'ma2');
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'a' and kind = 'chat_reply'), 1, 'push: una chat_reply all''autore citato');
select is((select group_key from private.notification_queue where kind = 'chat_reply' limit 1), 'chatreply:' || :'room', 'push: gruppo per room (coalescente)');
select is((select count(*)::int from private.notification_queue where user_id = :'a' and kind = 'chat_message'), 0, 'push: non raddoppia con la notifica generica');
select ok((select params::text !~ 'risposta di b|da a due' from private.notification_queue where kind = 'chat_reply' limit 1), 'push: nessun testo');
select is((select count(*)::int from private.notification_queue where user_id = :'b' and kind = 'chat_reply'), 0, 'push: mai a se stessi');
select tests.authenticate_as(:'a');
select send_chat_message(:'room', 'a si risponde', null, :'ma2');
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'a' and category = 'chat'), 1, 'push: nemmeno rispondendo a sé stessi');
select is((select body from private.render_notification('en', 'chat_reply', 1, '{"handle": "volpe.viola", "room_id": "r"}'::jsonb)), '@volpe.viola replied to your message', 'push: testo EN');
select is((select body from private.render_notification('it', 'chat_reply', 1, '{"handle": "volpe.viola", "room_id": "r"}'::jsonb)), '@volpe.viola ha risposto al tuo messaggio', 'push: testo IT');
select is((select count(*)::int from private.due_notification_groups(now()) where kind = 'chat_reply'), 1, 'push: il gruppo è consegnabile');

-- ================================================================ direct messages
select tests.create_user('aquila.gialla') as d1 \gset
select tests.create_user('cigno.bianco') as d2 \gset
select tests.create_user('tigre.arancio') as d3 \gset
select tests.follow(:'d1', :'d2');
select tests.follow(:'d3', :'d2');
select tests.authenticate_as(:'d1');
select open_dm_thread('cigno.bianco') as t12 \gset
select send_dm(:'t12', 'primo messaggio con testo') as m1id \gset
reset role;
select id as m1 from public.dm_messages where thread_id = :'t12' \gset
select tests.authenticate_as(:'d3');
select open_dm_thread('cigno.bianco') as t32 \gset
select send_dm(:'t32', 'altro thread');
reset role;
select id as m3 from public.dm_messages where thread_id = :'t32' \gset
delete from private.notification_queue;
select tests.authenticate_as(:'d2');
select ok((select id is not null from send_dm(:'t12', 'rispondo', :'m1')), 'dm: risposta a un messaggio dello stesso thread');
select ok((select id is not null from send_dm(:'t12', 'senza risposta')), 'dm: l''invio con due argomenti funziona ancora');
select throws_ok(format($$select send_dm(%L, 'x', %L)$$, :'t12', :'m3'), 'P0001', 'INVALID_REPLY', 'dm: non si risponde a un messaggio di un altro thread');
select throws_ok(format($$select send_dm(%L, 'x', %L)$$, :'t12', gen_random_uuid()), 'P0001', 'INVALID_REPLY', 'dm: messaggio inesistente');
select is((select reply_to ->> 'author_handle' from get_dm_messages(:'t12') where text = 'rispondo'), 'aquila.gialla', 'dm lettura: handle citato');
select is((select reply_to ->> 'snippet' from get_dm_messages(:'t12') where text = 'rispondo'), 'primo messaggio con testo', 'dm lettura: snippet');
select is((select reply_to ->> 'kind' from get_dm_messages(:'t12') where text = 'rispondo'), 'text', 'dm lettura: tipo text');
select is((select reply_to from get_dm_messages(:'t12') where text = 'senza risposta'), null, 'dm lettura: nessuna citazione');
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'d1' and kind = 'dm_message'), 2, 'dm push: quella dei DM esiste già e non si duplica (una per messaggio)');
select is((select count(*)::int from private.notification_queue where kind = 'chat_reply' and user_id = :'d1'), 0, 'dm push: nessuna chat_reply per i DM');
-- the quoted message expires: "unavailable"
delete from public.dm_messages where id = :'m1';
select tests.authenticate_as(:'d2');
select is((select reply_to ->> 'unavailable' from get_dm_messages(:'t12') where text = 'rispondo'), 'true', 'dm: messaggio citato scaduto: non disponibile');
reset role;
select tests.authenticate_as(:'d1');
select is((select count(*)::int from get_dm_messages(:'t12')), 2, 'dm: i messaggi restano');
reset role;
-- a block closes the thread: no reply, no read
insert into public.blocks (blocker_id, blocked_id) values (:'d2', :'d1');
select tests.authenticate_as(:'d1');
select throws_ok(format($$select send_dm(%L, 'x', null)$$, :'t12'), 'P0001', 'NOT_LINKED', 'dm blocco: nessun invio');
reset role;

-- room expiry cascades everything
delete from public.chat_rooms where id = :'room';
select is((select count(*)::int from public.chat_messages where room_id = :'room'), 0, 'scadenza: la room porta via messaggi e risposte');

select * from finish();
rollback;
