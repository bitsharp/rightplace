begin;
\ir helpers/setup.psql
select plan(53);

-- Prompt 27: likes on comments, one level of replies. Visibility = the post's (principle 6); the block always wins;
-- who liked is never exposed to people who cannot see the comment; pushes never carry text.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as au \gset
select tests.create_user('gatto.blu') as fr \gset
select tests.create_user('panda.rosa') as st \gset
select tests.create_user('orso.verde') as outsider \gset
select tests.create_user('lupo.nero') as bl \gset
select tests.make_venue('Locale commenti') as v \gset
-- everyone who sees the post follows its author; fr is linked to me, st is not
select tests.follow(:'me', :'au');
select tests.follow(:'fr', :'au');
select tests.follow(:'st', :'au');
select tests.follow(:'bl', :'au');
select tests.follow(:'me', :'fr');
select tests.make_post(:'au', :'v', now() - interval '1 hour', now() + interval '7 days') as p \gset
select tests.make_post(:'au', :'v', now() - interval '1 hour', now() + interval '7 days') as p2 \gset
insert into post_comments (post_id, user_id, text) values (:'p', :'au', 'principale') returning id as c1 \gset
insert into post_comments (post_id, user_id, text) values (:'p2', :'au', 'altro post') returning id as c2 \gset

-- ================================================================ replies
select tests.authenticate_as(:'me');
select comment_id as r1 from add_post_comment(:'p', 'risposta uno', :'c1'::uuid) \gset
select is((select parent_id from post_comments where id = :'r1'), :'c1'::uuid, 'risposta: parent_id è il commento principale');

reset role;
select tests.authenticate_as(:'me');
select comment_id as r2 from add_post_comment(:'p', 'risposta alla risposta', :'r1'::uuid) \gset
select is((select parent_id from post_comments where id = :'r2'), :'c1'::uuid, 'risposta a una risposta: normalizzata al commento principale');
select is((select count(*)::int from post_comments where parent_id is null and post_id = :'p'), 1, 'un solo livello: nessuna risposta diventa principale');
select throws_ok(format($$select add_post_comment(%L, 'x', %L)$$, :'p', :'c2'), 'P0001', 'INVALID_PARENT',
  'risposta: il commento principale deve essere dello stesso post');
select throws_ok(format($$select add_post_comment(%L, 'x', %L)$$, :'p', gen_random_uuid()), 'P0001', 'INVALID_PARENT',
  'risposta: commento principale inesistente rifiutato');
select is((select count(*)::int from add_post_comment(:'p', 'senza genitore')), 1, 'la firma a due argomenti continua a funzionare (p_parent_id opzionale)');

reset role;
select throws_ok(format($$insert into post_comments (post_id, user_id, text, parent_id) values (%L, %L, 'x', %L)$$, :'p', :'me', :'r1'),
  'P0001', 'INVALID_PARENT', 'trigger: un genitore che è a sua volta una risposta è rifiutato anche con insert diretto');
select throws_ok(format($$insert into post_comments (post_id, user_id, text, parent_id) values (%L, %L, 'x', %L)$$, :'p2', :'me', :'c1'),
  'P0001', 'INVALID_PARENT', 'trigger: un genitore di un altro post è rifiutato anche con insert diretto');

select tests.authenticate_as(:'outsider');
select throws_ok(format($$select add_post_comment(%L, 'x', %L)$$, :'p', :'c1'), 'P0001', 'POST_NOT_FOUND',
  'risposta: chi non vede il post non può rispondere');

-- ================================================================ notifications of replies
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'au' and kind = 'comment_reply' and group_key = 'reply:' || :'c1'), 2,
  'push: una riga per risposta all''autore del commento principale');
select is((select category from private.notification_queue where kind = 'comment_reply' limit 1), 'feed', 'push risposta: categoria feed');
select is((select params from private.notification_queue where kind = 'comment_reply' order by id desc limit 1)::text !~ 'risposta', true,
  'push risposta: nessun testo del commento nei parametri');
select is((select count(*)::int from private.notification_queue where kind = 'comment_reply' and user_id = :'me'), 0,
  'push: la risposta a un commento di un altro non notifica chi risponde');
select tests.authenticate_as(:'au');
select add_post_comment(:'p', 'mi rispondo da solo', :'c1'::uuid);
reset role;
select is((select count(*)::int from private.notification_queue where kind = 'comment_reply' and user_id = :'au'), 2, 'push: mai a se stessi');
update profiles set notification_prefs = notification_prefs || '{"feed": false}'::jsonb where id = :'au';
select tests.authenticate_as(:'me');
select add_post_comment(:'p', 'altra risposta', :'c1'::uuid);
reset role;
select is((select count(*)::int from private.notification_queue where kind = 'comment_reply' and user_id = :'au'), 2, 'push: preferenza feed spenta rispettata');
update profiles set notification_prefs = notification_prefs || '{"feed": true}'::jsonb where id = :'au';

-- ================================================================ reading
select tests.authenticate_as(:'me');
select is((select reply_count from get_post_comments(:'p') where comment_id = :'c1'), 4, 'lettura: reply_count del commento principale');
select is((select count(*)::int from get_post_comments(:'p') where parent_id = :'c1'), 4, 'lettura: le risposte tornano con parent_id');
select is((select count(*)::int from get_post_comments(:'p') where parent_id is null), 2, 'lettura: i principali (c1 e il commento senza genitore)');
select is((select count(*)::int from get_post_comments(:'p', null, 1) where parent_id is null), 1, 'lettura: il limite conta i commenti principali');
select ok((select bool_and(parent_id = :'c1'::uuid) from get_post_comments(:'p', null, 1) where parent_id is not null) is not false,
  'lettura: con il limite tornano solo le risposte dei principali in pagina');

-- ================================================================ likes
select is((select (like_count, liked_by_me)::text from set_post_comment_like(:'c1', true)), '(1,t)', 'like: messo, conta 1 e liked_by_me');
select is((select (like_count, liked_by_me)::text from set_post_comment_like(:'c1', true)), '(1,t)', 'like: idempotente');
reset role;
select is((select count(*)::int from private.notification_queue where kind = 'comment_like' and user_id = :'au' and group_key = 'comment:' || :'c1'), 1,
  'push like: una sola riga anche se il like è ripetuto');
select is((select params from private.notification_queue where kind = 'comment_like' limit 1)::text !~ 'principale', true, 'push like: nessun testo');
select tests.authenticate_as(:'me');
select is((select (like_count, liked_by_me)::text from set_post_comment_like(:'c1', false)), '(0,f)', 'like: tolto');
select set_post_comment_like(:'c1', true);

-- fr (linked to me) liked earlier than st (stranger to me): my top_liker is the linked one
reset role;
insert into post_comment_likes (comment_id, user_id, created_at) values (:'c1', :'fr', now() - interval '2 hours'), (:'c1', :'st', now() - interval '1 hour');
select tests.authenticate_as(:'me');
select is((select (like_count, top_liker ->> 'handle')::text from get_post_comments(:'p') where comment_id = :'c1'), '(3,gatto.blu)',
  'top_liker: preferisce chi è linked con me anche se meno recente');
select is((select top_liker ->> 'user_id' from get_post_comments(:'p') where comment_id = :'c1'), :'fr', 'top_liker: porta user_id e handle');
reset role;
select tests.authenticate_as(:'st');
select is((select top_liker ->> 'handle' from get_post_comments(:'p') where comment_id = :'c1'), 'lince.rosso',
  'top_liker: senza nessun linked tra i liker vince il più recente');
select is((select liked_by_me from get_post_comments(:'p') where comment_id = :'c1'), true, 'lettura: liked_by_me per chi ha messo like');
reset role;

-- likers
select tests.authenticate_as(:'me');
select is((select array_agg(handle order by created_at desc) from get_post_comment_likers(:'c1')), array['lince.rosso', 'panda.rosa', 'gatto.blu'],
  'liker: dal più recente, con l''handle');
select is((select count(*)::int from get_post_comment_likers(:'c1', null, 1)), 1, 'liker: rispetta il limite');
select is((select count(*)::int from get_post_comment_likers(:'c1', now() - interval '90 minutes')), 1, 'liker: cursore p_before');
reset role;
select tests.authenticate_as(:'outsider');
select throws_ok(format($$select set_post_comment_like(%L, true)$$, :'c1'), 'P0001', 'COMMENT_NOT_FOUND', 'like: chi non vede il post non può metterlo');
select throws_ok(format($$select * from get_post_comment_likers(%L)$$, :'c1'), 'P0001', 'COMMENT_NOT_FOUND', 'liker: chi non vede il post non legge chi ha messo like');
select throws_ok(format($$select set_post_comment_like(%L, true)$$, gen_random_uuid()), 'P0001', 'COMMENT_NOT_FOUND', 'like: commento inesistente');
reset role;

-- blocks: bl blocked by me, with a like and a reply on my comment
select tests.authenticate_as(:'me');
select comment_id as cm from add_post_comment(:'p', 'mio commento', null) \gset
reset role;
insert into post_comment_likes (comment_id, user_id) values (:'c1', :'bl'), (:'cm', :'bl');
insert into post_comments (post_id, user_id, text, parent_id) values (:'p', :'bl', 'risposta del bloccato', :'cm');
insert into blocks (blocker_id, blocked_id) values (:'me', :'bl');
select tests.authenticate_as(:'me');
select is((select like_count from get_post_comments(:'p') where comment_id = :'c1'), 3, 'blocco: il like del bloccato non conta');
select is((select array_agg(handle order by handle) from get_post_comment_likers(:'c1')), array['gatto.blu', 'lince.rosso', 'panda.rosa'],
  'blocco: il bloccato non compare tra chi ha messo like');
select is((select reply_count from get_post_comments(:'p') where comment_id = :'cm'), 0, 'blocco: la risposta del bloccato non conta');
select is((select count(*)::int from get_post_comments(:'p') where user_id = :'bl'), 0, 'blocco: le risposte del bloccato non tornano');
reset role;
select tests.authenticate_as(:'bl');
select throws_ok(format($$select set_post_comment_like(%L, true)$$, :'cm'), 'P0001', 'COMMENT_NOT_FOUND', 'blocco: il bloccato non può mettere like a un commento di chi lo ha bloccato');
select throws_ok(format($$select add_post_comment(%L, 'x', %L)$$, :'p', :'cm'), 'P0001', 'INVALID_PARENT', 'blocco: né rispondergli');
reset role;
select is((select count(*)::int from private.notification_queue where user_id = :'me' and kind in ('comment_like', 'comment_reply')), 0, 'blocco: nessuna push a chi ha bloccato');

-- ================================================================ privileges, RLS, cascade
select tests.authenticate_as(:'me');
select throws_ok($$select * from post_comment_likes$$, '42501', null, 'post_comment_likes: nessuna lettura diretta');
select throws_ok(format($$insert into post_comment_likes (comment_id, user_id) values (%L, %L)$$, :'c2', :'me'), '42501', null,
  'post_comment_likes: nessuna scrittura diretta');
reset role;
select ok(not has_function_privilege('anon', 'set_post_comment_like(uuid, boolean)', 'execute')
      and not has_function_privilege('anon', 'get_post_comment_likers(uuid, timestamptz, int)', 'execute')
      and not has_function_privilege('anon', 'add_post_comment(uuid, text, uuid)', 'execute')
      and not has_function_privilege('anon', 'get_post_comments(uuid, timestamptz, int)', 'execute'), 'anon non esegue le RPC');
delete from post_comments where id = :'c1';
select is((select count(*)::int from post_comment_likes where comment_id = :'c1') + (select count(*)::int from post_comments where parent_id = :'c1'), 0,
  'cascade: eliminando un commento spariscono le sue risposte e i suoi like');
select is((select count(*)::int from post_comment_likes where comment_id = :'cm'), 1, 'cascade: i like degli altri commenti restano');
delete from posts where id = :'p';
select is((select count(*)::int from post_comment_likes where comment_id = :'cm'), 0, 'cascade: i like spariscono con il post (7 giorni)');

-- ================================================================ texts and coalescing of the pushes
select is((select body from private.render_notification('it', 'comment_reply', 1, '{"handle": "lince.rosso", "post_id": "P", "comment_id": "C"}')),
  '@lince.rosso ha risposto al tuo commento', 'testo IT della risposta');
select is((select url from private.render_notification('en', 'comment_like', 1, '{"handle": "lince.rosso", "post_id": "P", "comment_id": "C"}')),
  'rightplace://post/P?comment=C', 'deep link del like al commento: post con commento evidenziato');
select is((select body from private.render_notification('en', 'comment_like', 3, '{"handle": "lince.rosso"}')), '3 likes on your comment', 'testo EN coalescente');
select is((select body from private.render_notification('en', 'chat_like', 1, '{"handle": "lince.rosso", "room_id": "R"}')), '@lince.rosso liked your message', 'testo EN del like in chat');
select is((select url from private.render_notification('it', 'chat_like', 2, '{"room_id": "R"}')), 'rightplace://night/R/chat', 'deep link del like in chat: la chat della serata');

select * from finish();
rollback;
