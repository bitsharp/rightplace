begin;
\ir helpers/setup.psql
select plan(21);

-- Luca, Dec 2026 (Miro: "non si può cambiare nome più di 2 volte di fila"): up to 5 changes every 7 days.
select has_column('public', 'profiles', 'handle_window_started_at', 'profiles ha handle_window_started_at');
select has_column('public', 'profiles', 'handle_window_changes', 'profiles ha handle_window_changes');
select tests.create_user('lince.rosso') as a \gset
select tests.create_user('volpe.blu') as b \gset
select tests.create_user('orso.nero') as c \gset
select tests.create_user('gatto.verde') as d \gset

-- ---------------------------------------------------------------- five changes in a row, then wait
reset role;
update profiles set handle_confirmed_at = now() - interval '1 day', handle_changed_at = now() - interval '1 day' where id = :'a';
select tests.authenticate_as(:'a');
select is(set_handle('luca_1'), 'luca_1', '1° cambio');
select is(set_handle('luca_2'), 'luca_2', '2° cambio subito dopo');
select is(set_handle('luca_3'), 'luca_3', '3° cambio di fila');
select isnt(regenerate_handle(), 'luca_3', '4° cambio con regenerate_handle');
select is(set_handle('luca_5'), 'luca_5', '5° cambio nella stessa settimana');
select is((select handle_window_changes from profiles where id = auth.uid()), 5::smallint, 'conta 5 cambi');
select throws_ok($$ select set_handle('luca_6') $$, 'HANDLE_CHANGE_TOO_SOON', 'il 6° cambio in 7 giorni è rifiutato');
select throws_ok($$ select regenerate_handle() $$, 'HANDLE_CHANGE_TOO_SOON', 'anche regenerate_handle');
select is(set_handle('luca_5'), 'luca_5', 'lo stesso handle resta un no-op');

reset role;
update profiles set handle_window_started_at = now() - interval '6 days 23 hours' where id = :'a';
select tests.authenticate_as(:'a');
select throws_ok($$ select set_handle('luca_6') $$, 'HANDLE_CHANGE_TOO_SOON', 'prima dei 7 giorni è ancora presto');
reset role;
update profiles set handle_window_started_at = now() - interval '7 days 1 minute' where id = :'a';
select tests.authenticate_as(:'a');
select is(set_handle('luca_6'), 'luca_6', 'dopo 7 giorni si riparte');
select is((select handle_window_changes from profiles where id = auth.uid()), 1::smallint, 'con una settimana nuova');
select ok((select handle_window_started_at > now() - interval '1 minute' from profiles where id = auth.uid()),
  'che parte da questo cambio');

-- ---------------------------------------------------------------- rejections and no-ops do not count
reset role;
update profiles set handle_confirmed_at = now() - interval '1 day' where id = :'b';
select tests.authenticate_as(:'b');
select throws_ok($$ select set_handle('gatto.verde') $$, 'HANDLE_TAKEN', 'handle occupato rifiutato');
select is(set_handle('volpe.blu'), 'volpe.blu', 'stesso handle: no-op');
select is((select handle_window_changes from profiles where id = auth.uid()), 0::smallint, 'rifiuti e no-op non contano');

-- ---------------------------------------------------------------- onboarding is free and does not count
reset role;
select tests.authenticate_as(:'c');
select lives_ok($$ select set_handle('orso_1'); select set_handle('orso_2'); select confirm_handle() $$,
  'onboarding e conferma');
select is((select handle_window_changes from profiles where id = auth.uid()), 0::smallint,
  'i cambi in onboarding e la conferma non contano');

-- ---------------------------------------------------------------- the client cannot reset its own counter
reset role;
select tests.authenticate_as(:'d');
select throws_ok($$ update profiles set handle_window_changes = 0 where id = auth.uid() $$, '42501', null,
  'il client non può azzerare il contatore');

select * from finish();
rollback;
