begin;
\ir helpers/setup.psql
select plan(16);

-- Miro, Dec 2026: the author can delete their own message in a night chat or a DM and it leaves no trace:
-- the row, its likes and its photo go; a reply that quoted it keeps only "unavailable". Nobody else can delete it.
create function tests.room_of(p_venue uuid) returns uuid language sql as $$
  select r.id from public.chat_rooms r join public.nights n on n.id = r.night_id where n.venue_id = p_venue
$$;

select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as b \gset
select tests.create_user('gatto.blu') as c \gset
select tests.make_venue('Locale delete') as v \gset
select tests.make_declaration(:'a', :'v');
select tests.make_declaration(:'b', :'v');
select tests.room_of(:'v') as room \gset
select tests.follow(:'a', :'b');
select tests.follow(:'b', :'a');

insert into chat_messages (room_id, user_id, kind, text) values (:'room', :'a', 'text', 'da cancellare') returning id as mt \gset
insert into chat_messages (room_id, user_id, kind, photo_path) values (:'room', :'a', 'photo', :'a' || '/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.jpg') returning id as mp \gset
insert into chat_messages (room_id, user_id, kind, text, reply_to_id) values (:'room', :'b', 'text', 'risposta', :'mt') returning id as mr \gset
insert into chat_message_likes (message_id, room_id, user_id) values (:'mt', :'room', :'b');

-- ================================================================ night chat
select tests.authenticate_as(:'b');
select throws_ok(format($$select delete_chat_message(%L)$$, :'mt'), 'P0001', 'MESSAGE_NOT_FOUND', 'chat: non si cancella il messaggio di un altro');
reset role;
select is((select count(*)::int from chat_messages where id = :'mt'), 1, 'chat: il messaggio di a resta dopo il tentativo di b');

select tests.authenticate_as(:'a');
select lives_ok(format($$select delete_chat_message(%L)$$, :'mt'), 'chat: l''autore cancella il suo messaggio');
select lives_ok(format($$select delete_chat_message(%L)$$, :'mp'), 'chat: l''autore cancella la sua foto');
select throws_ok(format($$select delete_chat_message(%L)$$, :'mt'), 'P0001', 'MESSAGE_NOT_FOUND', 'chat: un messaggio già cancellato non esiste più');
reset role;
select is((select count(*)::int from chat_messages where id in (:'mt', :'mp')), 0, 'chat: righe sparite');
select is((select count(*)::int from chat_message_likes where message_id = :'mt'), 0, 'chat: spariti anche i like');
select is((select count(*)::int from private.storage_deletion_queue where bucket_id = 'chat-photos' and object_path = :'a' || '/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.jpg'), 1,
  'chat: la foto è in coda di cancellazione dallo Storage');
select tests.authenticate_as(:'b');
select is((select reply_to->>'unavailable' from get_room_messages(:'room') where message_id = :'mr'), 'true',
  'chat: la risposta non mostra più il testo citato');
reset role;

-- ================================================================ direct messages
select tests.authenticate_as(:'a');
select open_dm_thread('volpe.viola') as thread \gset
select id as dm from send_dm(:'thread', 'ciao segreto') \gset
reset role;
select tests.authenticate_as(:'b');
select throws_ok(format($$select delete_dm(%L)$$, :'dm'), 'P0001', 'MESSAGE_NOT_FOUND', 'dm: non si cancella il messaggio dell''altro');
reset role;
select tests.authenticate_as(:'c');
select throws_ok(format($$select delete_dm(%L)$$, :'dm'), 'P0001', 'MESSAGE_NOT_FOUND', 'dm: un estraneo riceve lo stesso errore');
reset role;
select tests.authenticate_as(:'a');
select lives_ok(format($$select delete_dm(%L)$$, :'dm'), 'dm: il mittente cancella il suo messaggio');
reset role;
select is((select count(*)::int from dm_messages where id = :'dm'), 0, 'dm: riga sparita');
select tests.authenticate_as(:'b');
select is((select count(*)::int from get_dm_messages(:'thread')), 0, 'dm: l''altro non lo vede più');
reset role;

-- ================================================================ privileges
select ok(not has_function_privilege('anon', 'public.delete_chat_message(uuid)', 'execute')
      and not has_function_privilege('anon', 'public.delete_dm(uuid)', 'execute'), 'anon non esegue le RPC di cancellazione');
select ok(has_function_privilege('authenticated', 'public.delete_chat_message(uuid)', 'execute')
      and has_function_privilege('authenticated', 'public.delete_dm(uuid)', 'execute'), 'authenticated le esegue');

select * from finish();
rollback;
