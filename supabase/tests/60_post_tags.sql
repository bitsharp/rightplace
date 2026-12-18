begin;
\ir helpers/setup.psql
select plan(13);

-- Miro, Dec 2026: tag people in stories (posts). Only people I follow (accepted), max 10, no block; the tagged person
-- sees the post and gets a push; a tag is shown only to the tagged person, the author and followers of the tagged one.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('gufo.verde') as fan \gset
select tests.create_user('lupo.nero') as pend \gset
select tests.make_venue('Arena Club') as v \gset
select tests.follow(:'me', :'friend');
select tests.follow(:'me', :'pend', 'pending');
select tests.follow(:'fan', :'me');
select tests.make_declaration(:'me', :'v');
delete from private.notification_queue;

select tests.authenticate_as(:'me');
select throws_ok(format('select * from create_post(%L, null, null, array[%L]::uuid[])', 'ciao', :'stranger'),
  'P0001', 'INVALID_TAGS', 'non posso taggare chi non seguo');
select throws_ok(format('select * from create_post(%L, null, null, array[%L]::uuid[])', 'ciao', :'pend'),
  'P0001', 'INVALID_TAGS', 'una richiesta pending non basta');
select throws_ok(format('select * from create_post(%L, null, null, array(select gen_random_uuid() from generate_series(1, 11)))', 'ciao'),
  'P0001', 'INVALID_TAGS', 'al massimo 10 tag');
select post_id as p from create_post('serata top', null, null, array[:'friend', :'friend', :'me']::uuid[]) \gset
reset role;
select is((select array_agg(user_id) from post_tags where post_id = :'p'), array[:'friend']::uuid[],
  'taggo l''amico una volta sola, mai me stesso');
select is((select array_agg(kind || ':' || category || ':' || (params ->> 'handle')) from private.notification_queue
            where user_id = :'friend'), array['post_tag:feed:lince.rosso'], 'il taggato riceve una notifica');
select is((select body from private.render_notification('it', 'post_tag', 1, '{"handle":"lince.rosso","post_id":"x"}'::jsonb)),
  '@lince.rosso ti ha taggato in una storia', 'testo italiano');
select is((select url from private.render_notification('en', 'post_tag', 1, '{"handle":"lince.rosso","post_id":"abc"}'::jsonb)),
  'rightplace://post/abc', 'apre il post');

-- the post is visible to followers only from the end of the night: push it to the past to check the tags
update posts set visible_from = now() - interval '1 hour' where id = :'p';

select tests.authenticate_as(:'friend');
select is((select count(*)::int from get_post_tags(array[:'p']::uuid[])), 1, 'il taggato vede il post e il suo tag');
reset role;
select tests.authenticate_as(:'fan');
select is((select count(*)::int from get_post_tags(array[:'p']::uuid[])), 0,
  'un follower dell''autore che non segue il taggato non vede il tag');
reset role;
select tests.follow(:'fan', :'friend');
select tests.authenticate_as(:'fan');
select is((select handle from get_post_tags(array[:'p']::uuid[])), 'volpe.viola', 'se segue anche il taggato lo vede');
reset role;
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from get_post_tags(array[:'p']::uuid[])), 0, 'uno sconosciuto non vede nulla');
reset role;
select tests.authenticate_as(:'me');
select is((select handle from get_post_tags(array[:'p']::uuid[])), 'volpe.viola', 'l''autore vede i suoi tag');

reset role;
select ok(obj_description('public.get_post_tags(uuid[])'::regprocedure) like 'Privacy:%', 'garanzia di privacy documentata');

select * from finish();
rollback;
