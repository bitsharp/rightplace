begin;
\ir helpers/setup.psql
select plan(14);

-- Dec 2026 (Luca): the nights of the main venues of Milano and Las Palmas, scraped from Xceed through Apify, shown as
-- tiles above the venue grid. Only the service role writes them; users read the upcoming ones of a city.
select tests.create_user('lince.rosso') as me \gset
select tests.make_venue('Arena Club') as arena \gset
update venues set location = extensions.st_setsrid(extensions.st_makepoint(9.1900, 45.4642), 4326)::extensions.geography
 where id = :'arena';

select is(import_external_events('xceed', jsonb_build_array(
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/friday-night/1', 'title', 'Friday Night',
    'venue_name', 'Arena Club', 'starts_at', now() + interval '10 hours', 'ends_at', now() + interval '16 hours',
    'image_url', 'https://images.xceed.me/a.jpg', 'lat', 45.4643, 'lng', 9.1901),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/old/2', 'title', 'Old',
    'venue_name', 'Somewhere', 'starts_at', now() - interval '3 days', 'ends_at', now() - interval '2 days',
    'lat', 45.47, 'lng', 9.2),
  jsonb_build_object('url', 'https://xceed.me/en/las-palmas-de-gran-canaria/event/playa/3', 'title', 'Playa',
    'venue_name', 'Playa', 'starts_at', now() + interval '1 day', 'lat', 28.13, 'lng', -15.43),
  jsonb_build_object('url', 'https://evil.example/x', 'title', 'Evil', 'venue_name', 'x',
    'starts_at', now() + interval '1 day', 'lat', 45.46, 'lng', 9.19),
  jsonb_build_object('url', 'https://xceed.me/en/tokyo/event/far/4', 'title', 'Far', 'venue_name', 'x',
    'starts_at', now() + interval '1 day', 'lat', 35.6, 'lng', 139.7),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/bad-image/5', 'title', 'Bad image', 'venue_name', 'x',
    'starts_at', now() + interval '1 day', 'image_url', 'javascript:alert(1)', 'lat', 45.46, 'lng', 9.19)
)), 4, 'importa solo eventi Xceed con link valido in una città attiva');
select is((select venue_id from external_events where title = 'Friday Night'), :'arena'::uuid,
  'collega l''evento al locale con lo stesso nome lì vicino');
select is((select image_url from external_events where title = 'Bad image'), null, 'un''immagine non https viene scartata');
select is(import_external_events('xceed', jsonb_build_array(
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/friday-night/1', 'title', 'Friday Night!',
    'venue_name', 'Arena Club', 'starts_at', now() + interval '10 hours', 'lat', 45.4643, 'lng', 9.1901))), 1,
  'reimportare aggiorna');
select is((select count(*)::int from external_events where url = 'https://xceed.me/en/milano/event/friday-night/1'), 1,
  'senza duplicati');

select tests.authenticate_as(:'me');
select is((select array_agg(title order by starts_at) from get_external_events()), array['Friday Night!', 'Bad image'],
  'vedo i prossimi eventi della mia città, non quelli passati');
select is((select array_agg(title) from get_external_events('las-palmas')), array['Playa'], 'e quelli di un''altra città');
select is((select venue_id from get_external_events() where title = 'Friday Night!'), :'arena'::uuid, 'con il locale');
select throws_ok('select * from external_events', '42501', null, 'nessun client legge la tabella');
select throws_ok($$ select import_external_events('xceed', '[]') $$, '42501', null, 'nessun client importa');
reset role;

update private.feature_flags set enabled = false where name = 'external_events';
select tests.authenticate_as(:'me');
select is((select count(*)::int from get_external_events()), 0, 'l''interruttore li spegne per tutti');
reset role;
update private.feature_flags set enabled = true where name = 'external_events';

select private.purge_external_events();
select is((select count(*)::int from external_events where title = 'Old'), 0, 'gli eventi finiti da un giorno se ne vanno');
select is((select count(*)::int from external_events), 3, 'gli altri restano');
delete from venues where id = :'arena';
select is((select count(*)::int from external_events where title = 'Friday Night!' and venue_id is null), 1,
  'se il locale sparisce l''evento resta senza locale');

select * from finish();
rollback;
