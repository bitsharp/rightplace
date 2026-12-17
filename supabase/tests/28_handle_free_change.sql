begin;
\ir helpers/setup.psql
select plan(9);

-- 0028 gave one free change after onboarding, then one every 30 days; 0056 replaced that rule with
-- "up to 5 changes every 7 days" (test 56). What stays true of 0028 is checked here.
select has_column('public', 'profiles', 'handle_free_change_used', 'profiles ha ancora handle_free_change_used (deprecata)');
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.blu') as b \gset
select tests.create_user('gatto.verde') as c \gset

-- ---------------------------------------------------------------- existing account: confirmed yesterday
reset role;
update profiles set handle_confirmed_at = now() - interval '1 day', handle_changed_at = now() - interval '1 day'
 where id = :'a';
select tests.authenticate_as(:'a');
select is(set_handle('luca_97'), 'luca_97', 'confermato ieri: il primo cambio è subito possibile');
select ok((select handle_changed_at > now() - interval '1 minute' from profiles where id = auth.uid()),
  'handle_changed_at registra l''ultimo cambio');
select is(set_handle('luca_98'), 'luca_98', 'il secondo cambio di fila non aspetta più 30 giorni');

-- ---------------------------------------------------------------- rejections
reset role;
update profiles set handle_confirmed_at = now() - interval '1 day' where id = :'b';
select tests.authenticate_as(:'b');
select throws_ok($$ select set_handle('1x') $$, 'INVALID_HANDLE', 'formato invalido rifiutato');
select throws_ok($$ select set_handle('gatto.verde') $$, 'HANDLE_TAKEN', 'handle occupato rifiutato');

-- ---------------------------------------------------------------- regenerate right after confirm
reset role;
update profiles set handle_confirmed_at = now() - interval '1 day' where id = :'c';
select tests.authenticate_as(:'c');
select isnt(regenerate_handle(), 'gatto.verde', 'regenerate_handle dopo la conferma');
select lives_ok($$ select set_handle('gatto_1') $$, 'e subito dopo set_handle');

-- ---------------------------------------------------------------- grants
reset role;
select ok(not has_function_privilege('anon', 'public.set_handle(text)', 'execute')
      and not has_function_privilege('anon', 'public.regenerate_handle()', 'execute'), 'anon non esegue set_handle né regenerate_handle');

select * from finish();
rollback;
