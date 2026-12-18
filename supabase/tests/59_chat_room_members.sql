begin;
\ir helpers/setup.psql
select plan(5);

-- Miro, Dec 2026: in chat "@" suggests only the members of the chat, with the same visibility as the messages.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('gufo.verde') as outside \gset
select tests.create_user('lupo.nero') as blocked \gset
select tests.make_venue('Arena Club') as v \gset
select tests.make_venue('Altro Club') as other \gset
select tests.follow(:'me', :'friend');
select tests.follow(:'me', :'outside');
select tests.follow(:'me', :'blocked');
select tests.make_declaration(:'me', :'v') as mydecl \gset
select tests.make_declaration(:'friend', :'v');
select tests.make_declaration(:'stranger', :'v');
select tests.make_declaration(:'blocked', :'v');
select tests.make_declaration(:'outside', :'other');
insert into public.blocks (blocker_id, blocked_id) values (:'blocked', :'me');
select id as room from chat_rooms where night_id = (select night_id from declarations where id = :'mydecl') \gset

select tests.authenticate_as(:'me');
select is((select array_agg(handle) from get_room_members(:'room')), array['volpe.viola'],
  'solo i membri della chat che posso vedere: niente sconosciuti, niente chi è altrove, niente blocchi');
select is((select count(*)::int from get_room_members(:'room') where user_id = :'me'), 0, 'io non sono tra i suggerimenti');

reset role;
select tests.authenticate_as(:'outside');
select throws_ok(format('select * from get_room_members(%L)', :'room'), 'P0001', 'NOT_ROOM_MEMBER',
  'chi non è nella chat non vede i membri');

reset role;
select tests.authenticate_as(:'friend');
select is((select array_agg(handle order by handle) from get_room_members(:'room')), array['lince.rosso'],
  'l''amico vede me (follow in una direzione)');

reset role;
select ok(obj_description('public.get_room_members(uuid)'::regprocedure) like 'Privacy:%', 'garanzia di privacy documentata');

select * from finish();
rollback;
