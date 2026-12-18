begin;
\ir helpers/setup.psql
select plan(17);

-- Miro, Dec 2026: profile public/private and per-post public/private.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as fan \gset
select tests.create_user('orso.blu') as stranger \gset
select tests.create_user('lupo.nero') as blk \gset
select tests.make_venue('Arena Club') as v \gset
select tests.follow(:'fan', :'me');
select tests.make_declaration(:'me', :'v');
insert into public.blocks (blocker_id, blocked_id) values (:'me', :'blk');

-- ------------------------------------------------------------ defaults: everything private as before
select is((select is_public from profiles where id = :'me'), false, 'di base il profilo è privato');
select tests.authenticate_as(:'me');
select post_id as p_default from create_post('di base') \gset
select post_id as p_pub from create_post('per tutti', null, null, null, 'public') \gset
select throws_ok($$ select * from create_post('x', null, null, null, 'amici') $$, 'P0001', 'INVALID_ARGUMENT',
  'pubblico sconosciuto rifiutato');
reset role;
select is((select audience from posts where id = :'p_default'), 'followers', 'un profilo privato posta per i follower');
update posts set visible_from = now() - interval '1 hour';

-- ------------------------------------------------------------ a public post on a private profile
select tests.authenticate_as(:'stranger');
select is((select array_agg(post_id) from get_user_posts(:'me')), array[:'p_pub']::uuid[],
  'uno sconosciuto vede solo il post pubblico');
select is((select posts_count from get_profile_summary(:'me')), 1, 'e il profilo gli conta quel post');
select is((select followers_count from get_profile_summary(:'me')), null::int, 'ma non i follower di un profilo privato');
select is((select count(*)::int from get_feed()), 0, 'i post pubblici degli sconosciuti non entrano nel feed');
select lives_ok(format('select * from set_post_like(%L, true)', :'p_pub'), 'può mettere like a un post pubblico');
reset role;
select tests.authenticate_as(:'blk');
select is((select count(*)::int from get_user_posts(:'me')), 0, 'mai attraverso un blocco');
reset role;
select tests.authenticate_as(:'fan');
select is((select count(*)::int from get_feed()), 2, 'il follower vede entrambi i post nel feed');
reset role;

-- ------------------------------------------------------------ the profile becomes public
select tests.authenticate_as(:'me');
select is(set_profile_public(true), true, 'set_profile_public rende pubblico il mio profilo');
select set_my_bio('ciao a tutti');
select post_id as p_auto from create_post('auto') \gset
reset role;
select is((select audience from posts where id = :'p_auto'), 'public', 'un profilo pubblico posta in pubblico di default');
update posts set visible_from = now() - interval '1 hour';
select tests.authenticate_as(:'stranger');
select is((select bio from get_profile_summary(:'me')), 'ciao a tutti', 'uno sconosciuto vede la bio di un profilo pubblico');
select is((select followers_count from get_profile_summary(:'me')), 1, 'e i contatori');
select is((select count(*)::int from get_user_posts(:'me')), 2, 'ma non il post solo per i follower');
select is((select follow_state from get_profile_summary(:'me')), 'none', 'seguire resta una richiesta da accettare');
reset role;
select ok(private.can_see_avatar(:'stranger', :'me'), 'e la foto profilo');

select * from finish();
rollback;
