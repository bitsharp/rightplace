begin;
\ir helpers/setup.psql
select plan(19);

-- Prompt 29: realtime "ping" so an open map reloads when a friend declares. The ping carries no content (principle 6).
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.viola') as f1 \gset
select tests.create_user('gatto.blu') as f2 \gset
select tests.create_user('panda.rosa') as pend \gset
select tests.create_user('lupo.nero') as bl \gset
select tests.create_user('orso.verde') as stranger \gset
select tests.create_user('cane.giallo') as gone \gset
select tests.make_venue('Locale uno') as v \gset
select tests.follow(:'f1', :'a');
select tests.follow(:'f2', :'a');
select tests.follow(:'pend', :'a', 'pending');
select tests.follow(:'bl', :'a');
select tests.follow(:'gone', :'a');
select tests.follow(:'a', :'f1');  -- a follows f1 too, but nobody sees f1 declare here
insert into public.blocks (blocker_id, blocked_id) values (:'a', :'bl');
update public.profiles set deleted_at = now() where id = :'gone';

-- ================================================================ structure and privileges
select columns_are('public', 'map_pings', array['id', 'user_id', 'created_at'], 'il ping non ha colonne con locale, amico o intento');
select ok(exists (select 1 from pg_class where oid = 'public.map_pings'::regclass and relrowsecurity), 'RLS attiva');
select ok(not has_table_privilege('authenticated', 'public.map_pings', 'insert')
      and not has_table_privilege('authenticated', 'public.map_pings', 'update')
      and not has_table_privilege('authenticated', 'public.map_pings', 'delete')
      and not has_table_privilege('anon', 'public.map_pings', 'select'), 'i client non scrivono e anon non legge');
select ok(exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and tablename = 'map_pings'), 'in publication realtime');
select ok(exists (select 1 from cron.job where jobname = 'purge-map-pings' and schedule = '*/10 * * * *'), 'purge pianificato ogni 10 minuti');
select ok(obj_description('public.map_pings'::regclass, 'pg_class') is not null, 'tabella commentata con la garanzia di privacy');

-- ================================================================ who gets pinged
select tests.make_declaration(:'a', :'v') as d \gset
select is((select array_agg(user_id order by user_id) from public.map_pings), (select array_agg(x order by x) from unnest(array[:'f1'::uuid, :'f2'::uuid]) x),
  'ping solo ai follower accettati, non pending, bloccati, cancellati, estranei');
select is((select count(*)::int from public.map_pings where user_id = :'a'), 0, 'mai ping a se stessi');

-- dedup 5 s: a second change right after adds nothing
update public.declarations set intent = 'maybe' where id = :'d';
select is((select count(*)::int from public.map_pings), 2, 'dedup entro 5 secondi');

-- after 5 s a new change pings again (undeclare too)
update public.map_pings set created_at = now() - interval '10 seconds';
update public.declarations set intent = 'going' where id = :'d';
select is((select count(*)::int from public.map_pings), 4, 'dopo 5 secondi un nuovo cambio manda un nuovo ping');
update public.map_pings set created_at = now() - interval '10 seconds';
delete from public.declarations where id = :'d';
select is((select count(*)::int from public.map_pings), 6, 'anche annullare la dichiarazione manda il ping');

-- an expired declaration removed by the purge job is silent
update public.map_pings set created_at = now() - interval '10 seconds';
insert into public.declarations (user_id, night_id, intent, expires_at)
  select :'a', private.ensure_night(:'v', public.current_night_date((select city_id from public.venues where id = :'v')) - 3), 'going', now() - interval '1 day';
update public.map_pings set created_at = now() - interval '10 seconds';
delete from public.declarations where expires_at < now();
select is((select count(*)::int from public.map_pings where created_at > now() - interval '5 seconds'), 0, 'pulizia di dichiarazioni scadute: nessun ping');

-- a stranger declaring pings nobody who does not follow them
delete from public.map_pings;
select tests.make_declaration(:'stranger', :'v');
select is((select count(*)::int from public.map_pings), 0, 'nessun follower, nessun ping');

-- the audience is the declarant's followers: a follows f1, so a is pinged when f1 declares
delete from public.map_pings;
select tests.make_declaration(:'f1', :'v');
select is((select array_agg(user_id) from public.map_pings), array[:'a'::uuid], 'ping a chi segue il dichiarante (a segue f1)');

-- ================================================================ RLS
select tests.authenticate_as(:'a');
select is((select count(*)::int from public.map_pings), 1, 'a vede solo il proprio ping');
select throws_ok($$ insert into public.map_pings (user_id) values (gen_random_uuid()) $$, '42501', null, 'i client non inseriscono ping');
select throws_ok($$ delete from public.map_pings $$, '42501', null, 'i client non cancellano ping');
reset role;
select tests.authenticate_as(:'stranger');
select is((select count(*)::int from public.map_pings), 0, 'un estraneo non vede ping altrui');
reset role;

-- ================================================================ purge
update public.map_pings set created_at = now() - interval '11 minutes';
select private.purge_map_pings();
select is((select count(*)::int from public.map_pings), 0, 'purge dei ping più vecchi di 10 minuti');

select * from finish();
rollback;
