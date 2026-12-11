begin;
\ir helpers/setup.psql
select plan(16);

-- Prompt 30: record of the explicit consent to terms of use and privacy policy (date + version, GDPR accountability).
-- Written only by accept_terms, readable only by its owner, never exposed to other users.
select tests.create_user('lince.rosso') as me \gset
select tests.create_user('volpe.viola') as other \gset
select tests.follow(:'other', :'me');

-- ================================================================ structure
select has_column('public', 'profiles', 'terms_accepted_at', 'profiles.terms_accepted_at esiste');
select has_column('public', 'profiles', 'terms_version', 'profiles.terms_version esiste');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'terms_accepted_at', 'update'), 'terms_accepted_at non è nel grant di update diretto');
select ok(not has_column_privilege('authenticated', 'public.profiles', 'terms_version', 'update'), 'terms_version non è nel grant di update diretto');
select ok(not has_function_privilege('anon', 'public.accept_terms(text)', 'execute'), 'anon non esegue accept_terms');
select ok(has_function_privilege('authenticated', 'public.accept_terms(text)', 'execute'), 'authenticated esegue accept_terms');

-- ================================================================ writing
select tests.authenticate_as(:'me');
select is((select terms_version from public.profiles where id = auth.uid()), null, 'all''inizio nessun consenso registrato');
select throws_ok($$ update public.profiles set terms_version = 'x' where id = auth.uid() $$, '42501', null, 'niente update diretto della versione');
select throws_ok($$ select accept_terms('') $$, 'P0001', 'INVALID_TERMS_VERSION', 'versione vuota rifiutata');
select throws_ok($$ select accept_terms('   ') $$, 'P0001', 'INVALID_TERMS_VERSION', 'versione di soli spazi rifiutata');
select throws_ok($$ select accept_terms(repeat('x', 21)) $$, 'P0001', 'INVALID_TERMS_VERSION', 'versione oltre 20 caratteri rifiutata');
select accept_terms('2026-12-11');
select is((select terms_version from public.profiles where id = auth.uid()), '2026-12-11', 'la versione accettata viene registrata');
select ok((select terms_accepted_at from public.profiles where id = auth.uid()) > now() - interval '1 minute', 'la data del consenso è now()');
reset role;
select set_config('request.jwt.claims', '{}', true);
select throws_ok($$ select accept_terms('2026-12-11') $$, 'P0001', null, 'senza utente non si scrive');

-- ================================================================ reading
select tests.authenticate_as(:'other');
select is((select count(*)::int from public.profiles where terms_version is not null), 0, 'gli altri utenti non leggono il consenso altrui (RLS)');
reset role;
select is(
  (select count(*)::int from information_schema.columns where table_schema = 'public' and table_name = 'public_profiles' and column_name like 'terms%'),
  0, 'public_profiles non espone il consenso');

select * from finish();
rollback;
