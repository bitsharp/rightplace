begin;
\ir helpers/setup.psql
select plan(9);

-- Luca, Dec 2026: a push when a friend declares the night I already declared. Only people who follow the declarant
-- with an accepted follow (principle 6), never across a block, never for a change of intent.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('gufo.verde') as pend \gset
select tests.make_venue('Arena Club') as v \gset
select tests.make_venue('Altro Club') as other \gset
select tests.follow(:'me', :'friend');
select tests.follow(:'pend', :'friend', 'pending');

select tests.make_declaration(:'me', :'v', 'going');
select tests.make_declaration(:'stranger', :'v', 'going');
select tests.make_declaration(:'pend', :'v', 'maybe');
delete from private.notification_queue;

select tests.make_declaration(:'friend', :'v', 'maybe') as fdecl \gset
select is((select array_agg(user_id::text || ':' || category || ':' || kind) from private.notification_queue),
  array[:'me' || ':chat:friend_joined'], 'avvisa solo chi segue l''amico con follow accettato ed è già nella serata');
select is((select params ->> 'handle' from private.notification_queue), 'volpe.viola', 'con l''handle dell''amico');
select is((select params ->> 'venue_name' from private.notification_queue), 'Arena Club', 'e il nome del locale');
select ok((select group_key like 'joined:%' from private.notification_queue), 'raggruppata per serata');

delete from private.notification_queue;
update declarations set intent = 'going' where id = :'fdecl';
select is((select count(*)::int from private.notification_queue), 0, 'cambiare SI/FORSE non avvisa di nuovo');

delete from declarations where user_id = :'friend';
select tests.make_declaration(:'friend', :'other', 'going');
select is((select count(*)::int from private.notification_queue), 0, 'una serata diversa dalla mia non avvisa');

delete from declarations where user_id = :'friend';
insert into public.blocks (blocker_id, blocked_id) values (:'me', :'friend');
select tests.make_declaration(:'friend', :'v', 'going');
select is((select count(*)::int from private.notification_queue), 0, 'mai attraverso un blocco');
delete from public.blocks;
delete from declarations where user_id = :'friend';

select is((select body from private.render_notification('it', 'friend_joined', 1,
  '{"handle":"volpe.viola","venue_name":"Arena Club","venue_id":"x","senders":1}'::jsonb)),
  'Anche @volpe.viola ha scelto Arena Club per stasera', 'testo italiano');
select is((select url from private.render_notification('en', 'friend_joined', 2,
  '{"handle":"volpe.viola","venue_name":"Arena Club","venue_id":"abc","senders":2}'::jsonb)),
  'rightplace://venue/abc', 'apre la scheda del locale');

select * from finish();
rollback;
