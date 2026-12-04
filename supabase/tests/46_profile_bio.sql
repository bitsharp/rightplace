begin;
\ir helpers/setup.psql
select plan(31);

-- Prompt 28 block A: bio of the profile. Visible like the photo: to its owner and to anyone with an accepted follow in
-- either direction (private.is_linked), never across a block, never to strangers, pending requests or searches.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as fol \gset
select tests.create_user('gatto.blu') as fing \gset
select tests.create_user('panda.rosa') as pen \gset
select tests.create_user('orso.verde') as str \gset
select tests.create_user('lupo.nero') as blk \gset
select tests.follow(:'fol', :'me');
select tests.follow(:'me', :'fing');
select tests.follow(:'pen', :'me', 'pending');
select tests.follow(:'blk', :'me');

-- ================================================================ structure
select has_column('public', 'profiles', 'bio', 'profiles.bio esiste');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'bio', 'update'), 'bio non è nel grant di update diretto');
select ok(not has_function_privilege('anon', 'public.set_my_bio(text)', 'execute'), 'anon non esegue set_my_bio');
select ok(has_function_privilege('authenticated', 'public.set_my_bio(text)', 'execute'), 'authenticated esegue set_my_bio');

-- ================================================================ writing
select tests.authenticate_as(:'me');
select throws_ok($$ update public.profiles set bio = 'x' where id = auth.uid() $$, '42501', null, 'niente update diretto della bio');
select is((select set_my_bio('  Ciao a tutti 🎉  ')), 'Ciao a tutti 🎉', 'trim, emoji ammesse, restituisce il testo salvato');
select is((select bio from get_profile_summary(:'me')), 'Ciao a tutti 🎉', 'il proprio profilo legge la propria bio');
select is((select set_my_bio('riga1' || chr(10) || 'riga2' || chr(10) || 'riga3' || chr(10) || 'riga4')), 'riga1' || chr(10) || 'riga2' || chr(10) || 'riga3' || chr(10) || 'riga4', '4 righe ok');
select throws_ok($$ select set_my_bio('1' || chr(10) || '2' || chr(10) || '3' || chr(10) || '4' || chr(10) || '5') $$, 'P0001', 'INVALID_BIO', '5 righe rifiutate');
select is((select set_my_bio('a' || chr(13) || chr(10) || 'b')), 'a' || chr(10) || 'b', 'CRLF normalizzato a LF');
select is((select set_my_bio(repeat('x', 150))), repeat('x', 150), '150 caratteri ok');
select throws_ok($$ select set_my_bio(repeat('x', 151)) $$, 'P0001', 'INVALID_BIO', '151 caratteri rifiutati');
select is((select set_my_bio('   ')), null, 'solo spazi: svuota');
select is((select bio from get_profile_summary(:'me')), null, 'dopo lo svuotamento la bio è null');
select is((select set_my_bio(null)), null, 'null: svuota');
select set_my_bio('Bio di lince');
reset role;
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$ select set_my_bio('x') $$, 'P0001', null, 'senza utente non si scrive');
select throws_ok($$ update public.profiles set bio = repeat('y', 151) where handle = 'lince.rosso' $$, '23514', null, 'check sul tavolo: max 150 caratteri');

-- ================================================================ reading
select tests.authenticate_as(:'fol');
select is((select bio from get_profile_summary(:'me')), 'Bio di lince', 'chi mi segue (accettato) la vede');
reset role;
select tests.authenticate_as(:'fing');
select is((select bio from get_profile_summary(:'me')), 'Bio di lince', 'chi seguo io (accettato) la vede (direzione opposta)');
reset role;
select tests.authenticate_as(:'pen');
select is((select (handle, bio)::text from get_profile_summary(:'me')), '(lince.rosso,)', 'richiesta pending: identità sì, bio no');
reset role;
select tests.authenticate_as(:'str');
select is((select (handle, bio)::text from get_profile_summary(:'me')), '(lince.rosso,)', 'sconosciuto: bio null');
reset role;
insert into public.blocks (blocker_id, blocked_id) values (:'me', :'blk');
select tests.authenticate_as(:'blk');
select is((select count(*)::int from get_profile_summary(:'me')), 0, 'blocco: il profilo non esiste per il bloccato');
reset role;
-- dropping the follow removes the visibility at once
delete from public.follows where follower_id = :'fol' and followee_id = :'me';
select tests.authenticate_as(:'fol');
select is((select bio from get_profile_summary(:'me')), null, 'se il follow cade la bio sparisce subito');
reset role;

-- ================================================================ never elsewhere
select is((select array_agg(c.column_name::text) from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'public_profiles' and c.column_name = 'bio'),
  null, 'public_profiles non ha la bio');
select is(
  (select array_agg(p.proname::text order by p.proname) from pg_proc p join pg_namespace n on n.oid = p.pronamespace,
     unnest(coalesce(p.proargnames, '{}')) with ordinality a(arg, i)
   where n.nspname = 'public' and p.proargmodes is not null and p.proargmodes[i] in ('o', 't') and arg = 'bio'),
  array['get_profile_summary'], 'solo il riepilogo del profilo restituisce la bio (non ricerche, liste, chat, notifiche)');
select tests.authenticate_as(:'str');
select is((select count(*)::int from search_users('lince')), 1, 'la ricerca trova l''handle');
select is((select to_jsonb(s)::text !~ 'Bio di lince' from search_users('lince') s limit 1), true, 'la ricerca non contiene la bio');
reset role;
select ok(not has_function_privilege('anon', 'public.get_profile_summary(uuid)', 'execute'), 'anon non legge il riepilogo');
select ok(obj_description('public.get_profile_summary(uuid)'::regprocedure, 'pg_proc') ~ 'bio', 'il commento della RPC documenta la bio');
select ok(obj_description('public.set_my_bio(text)'::regprocedure, 'pg_proc') is not null, 'set_my_bio ha il commento di privacy');

-- account deletion erases the bio with the other personal fields
select tests.authenticate_as(:'str');
select set_my_bio('da cancellare');
select delete_my_account();
reset role;
select is((select bio from public.profiles where id = :'str'), null, 'delete_my_account svuota la bio');

select * from finish();
rollback;
