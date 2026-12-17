begin;
\ir helpers/setup.psql
select plan(12);

-- Miro, Dec 2026: videos in the night chat and in posts/stories. A video is a media file like a photo: same columns,
-- same visibility RPCs, same signed URLs; only the file shape changes (<my id>/<uuid>.mp4 or .mov).
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as b \gset
select tests.make_venue('Test Club') as v \gset
select tests.make_declaration(:'a', :'v', 'going') as decl_a \gset
select id as room from chat_rooms where night_id = (select night_id from declarations where id = :'decl_a') \gset

-- ------------------------------------------------------------ buckets
select ok((select 'video/mp4' = any (allowed_mime_types) and 'video/quicktime' = any (allowed_mime_types)
             from storage.buckets where id = 'posts'), 'il bucket dei post accetta mp4 e mov');
select ok((select 'video/mp4' = any (allowed_mime_types) and 'video/quicktime' = any (allowed_mime_types)
             from storage.buckets where id = 'chat-photos'), 'il bucket della chat accetta mp4 e mov');
select is((select file_size_limit from storage.buckets where id = 'posts'), 52428800::bigint, 'post: fino a 50 MB');
select is((select file_size_limit from storage.buckets where id = 'chat-photos'), 52428800::bigint, 'chat: fino a 50 MB');

-- ------------------------------------------------------------ night chat
select tests.authenticate_as(:'a');
select lives_ok(format($$ select * from send_chat_message(%L, null, %L) $$, :'room', :'a' || '/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.mp4'),
  'chat: video mp4 con path <mio id>/<uuid>.mp4');
select lives_ok(format($$ select * from send_chat_message(%L, null, %L) $$, :'room', :'a' || '/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.mov'),
  'chat: video mov');
select throws_ok(format($$ select * from send_chat_message(%L, null, %L) $$, :'room', :'b' || '/cccccccc-cccc-4ccc-8ccc-cccccccccccc.mp4'),
  'P0001', 'INVALID_PHOTO_PATH', 'chat: non il video di un altro');
select throws_ok(format($$ select * from send_chat_message(%L, null, %L) $$, :'room', :'a' || '/cccccccc-cccc-4ccc-8ccc-cccccccccccc.exe'),
  'P0001', 'INVALID_PHOTO_PATH', 'chat: altre estensioni rifiutate');
select is((select count(*)::int from get_chat_photo_paths(array(
    select id from chat_messages where photo_path like '%.mp4' or photo_path like '%.mov'))), 2,
  'i video si firmano come le foto (stesso filtro di visibilità)');

-- ------------------------------------------------------------ posts
select lives_ok(format($$ select * from create_post(null, %L) $$, :'a' || '/dddddddd-dddd-4ddd-8ddd-dddddddddddd.mp4'),
  'post: video senza didascalia');
select throws_ok(format($$ select * from create_post(null, %L) $$, :'a' || '/dddddddd-dddd-4ddd-8ddd-dddddddddddd.mp4x'),
  'P0001', 'INVALID_PHOTO_PATH', 'post: estensione sbagliata rifiutata');
select throws_ok(format($$ select * from create_post(null, %L) $$, :'b' || '/eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee.mov'),
  'P0001', 'INVALID_PHOTO_PATH', 'post: non il video di un altro');

select * from finish();
rollback;
