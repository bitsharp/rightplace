begin;
\ir helpers/setup.psql
select plan(21);

-- Dec 2026: the Friends tab becomes an Instagram-style grid of venues. Every venue of the city is there; opening one
-- scrolls its posts that I may see (public ones, and the followers-only ones of the people I follow). Venues with
-- posts I have not seen yet come first.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as friend \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('lupo.nero') as blk \gset
select tests.create_user('gufo.verde', 25, 'female', 'las-palmas') as canary \gset
select tests.make_venue('Arena Club') as arena \gset
select tests.make_venue('Bosco Bar', 'bar') as bosco \gset
select tests.make_venue('Cielo Rooftop', 'rooftop') as cielo \gset
select tests.make_venue('Playa Club', 'club', 'las-palmas') as playa \gset
select tests.follow(:'me', :'friend');
insert into public.blocks (blocker_id, blocked_id) values (:'me', :'blk');

-- friend: followers-only post at Bosco; stranger: one public + one followers-only at Cielo; blocked: public at Arena
select tests.make_post(:'friend', :'bosco', now() - interval '3 hours', now() + interval '6 days') as p_friend \gset
select tests.make_post(:'stranger', :'cielo', now() - interval '2 hours', now() + interval '6 days') as p_pub \gset
select tests.make_post(:'stranger', :'cielo', now() - interval '1 hour', now() + interval '6 days') as p_priv \gset
select tests.make_post(:'blk', :'arena', now() - interval '1 hour', now() + interval '6 days') as p_blk \gset
select tests.make_post(:'friend', :'bosco', now() + interval '5 hours', now() + interval '7 days') as p_future \gset
update posts set audience = 'public' where id in (:'p_pub', :'p_blk');
update posts set photo_path = user_id || '/' || gen_random_uuid() || '.jpg' where id = :'p_pub';

-- ------------------------------------------------------------ the grid
select tests.authenticate_as(:'me');
select is((select count(*)::int from get_venue_feed_grid() where venue_id in (:'arena', :'bosco', :'cielo')), 3,
  'tutti i locali della mia città compaiono, anche senza post');
select is((select count(*)::int from get_venue_feed_grid() where venue_id = :'playa'), 0,
  'non quelli di un''altra città');
select is((select count(*)::int from get_venue_feed_grid('las-palmas') where venue_id = :'playa'), 1,
  'ma posso chiedere un''altra città');
select is((select new_count from get_venue_feed_grid() where venue_id = :'cielo'), 1,
  'di uno sconosciuto conto solo il post pubblico');
select is((select new_count from get_venue_feed_grid() where venue_id = :'bosco'), 1,
  'di chi seguo anche il post solo follower, non quello non ancora visibile');
select is((select post_count from get_venue_feed_grid() where venue_id = :'arena'), 0,
  'mai i post di chi ho bloccato');
select is((select cover_post_id from get_venue_feed_grid() where venue_id = :'cielo'), :'p_pub'::uuid,
  'la copertina è l''ultimo post che posso vedere');
select is((select array_agg(venue_id order by ord) from (
             select venue_id, row_number() over () as ord from get_venue_feed_grid()
              where venue_id in (:'arena', :'bosco', :'cielo')) g),
          array[:'cielo', :'bosco', :'arena']::uuid[],
  'i locali con post nuovi vengono prima, il più recente in testa');

-- ------------------------------------------------------------ opening a venue
select is((select array_agg(post_id) from get_venue_posts(:'cielo')), array[:'p_pub']::uuid[],
  'nel locale vedo i post pubblici degli sconosciuti');
select is((select array_agg(post_id) from get_venue_posts(:'bosco')), array[:'p_friend']::uuid[],
  'e quelli solo follower di chi seguo');
select is((select count(*)::int from get_venue_posts(:'arena')), 0, 'mai attraverso un blocco');
select lives_ok(format('select mark_venue_feed_seen(%L)', :'cielo'), 'segno il locale come visto');
select is((select new_count from get_venue_feed_grid() where venue_id = :'cielo'), 0, 'e non ha più post nuovi');
select is((select post_count from get_venue_feed_grid() where venue_id = :'cielo'), 1, 'ma i post restano');
select is((select array_agg(venue_id order by ord) from (
             select venue_id, row_number() over () as ord from get_venue_feed_grid()
              where venue_id in (:'arena', :'bosco', :'cielo')) g),
          array[:'bosco', :'cielo', :'arena']::uuid[],
  'ora Bosco, che ha ancora post nuovi, sale in testa');
reset role;

-- my own posts are never "new" for me
select tests.make_post(:'me', :'arena', now() - interval '10 minutes', now() + interval '6 days') as p_mine \gset
select tests.authenticate_as(:'me');
select is((select new_count from get_venue_feed_grid() where venue_id = :'arena'), 0, 'i miei post non sono mai nuovi');
select is((select post_count from get_venue_feed_grid() where venue_id = :'arena'), 1, 'ma li vedo nel locale');
reset role;

-- ------------------------------------------------------------ keyset pagination, newest first
select tests.authenticate_as(:'friend');
select is((select count(*)::int from get_venue_posts(:'bosco', null, null, 1)), 1, 'una pagina alla volta');
reset role;

-- ------------------------------------------------------------ the seen table is private
select tests.authenticate_as(:'me');
select throws_ok('select * from venue_feed_seen', '42501', null, 'nessun client legge chi ha visto cosa');
select throws_ok(format('select mark_venue_feed_seen(%L)', gen_random_uuid()), 'P0001', 'NOT_FOUND',
  'un locale inesistente è NOT_FOUND');
reset role;
select set_config('request.jwt.claims', '{}', true);
select throws_ok('select * from get_venue_feed_grid()', 'P0001', 'NOT_AUTHENTICATED', 'serve un utente');

select * from finish();
rollback;
