begin;
\ir helpers/setup.psql
select plan(12);

-- Dec 20 2026 (Luca): Xceed nights go on the map and in the venue page, with the type of night (genres, line-up,
-- description). The actor often gives no coordinates, so the venue is also found by a looser name match.
select tests.create_user('lince.rosso') as me \gset
select tests.make_venue('Alcatraz') as alcatraz \gset
select tests.make_venue('Café Rouge') as rouge \gset
select tests.make_venue('Bar') as bar \gset
update venues set location = extensions.st_setsrid(extensions.st_makepoint(9.1800, 45.4900), 4326)::extensions.geography
 where id = :'alcatraz';

select is(import_external_events('xceed', jsonb_build_array(
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/a/1', 'title', 'Techno Night',
    'venue_name', 'Alcatraz Milano', 'starts_at', now() + interval '2 hours', 'city_slug', 'milano',
    'genres', jsonb_build_array('Techno', 'House'), 'lineup', jsonb_build_array('Anna', 'Bob'),
    'about', 'Una notte lunga'),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/b/2', 'title', 'Rouge',
    'venue_name', 'CAFE ROUGE', 'starts_at', now() + interval '3 hours', 'city_slug', 'milano'),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/c/3', 'title', 'Magenta',
    'venue_name', 'Bar Magenta', 'starts_at', now() + interval '3 hours', 'city_slug', 'milano'),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/d/4', 'title', 'Open air',
    'venue_name', 'Nowhere Park', 'starts_at', now() + interval '3 hours', 'lat', 45.47, 'lng', 9.21),
  jsonb_build_object('url', 'https://xceed.me/en/milano/event/e/5', 'title', 'Too much',
    'venue_name', 'Nowhere', 'starts_at', now() + interval '3 hours', 'city_slug', 'milano',
    'genres', (select jsonb_agg('G' || g) from generate_series(1, 20) g), 'about', repeat('x', 2000))
)), 5, 'importa anche generi, line-up e descrizione');

select is((select venue_id from external_events where title = 'Techno Night'), :'alcatraz'::uuid,
  'senza coordinate trova il locale il cui nome è contenuto in quello dell''evento');
select is((select venue_id from external_events where title = 'Rouge'), :'rouge'::uuid,
  'ignora maiuscole e accenti');
select is((select venue_id from external_events where title = 'Magenta'), null,
  'un nome troppo corto non basta per collegare un locale');
select is((select genres from external_events where title = 'Techno Night'), array['Techno', 'House'], 'i generi');
select is((select lineup from external_events where title = 'Techno Night'), array['Anna', 'Bob'], 'la line-up');
select is((select cardinality(genres) from external_events where title = 'Too much'), 6, 'al massimo 6 generi');
select is((select char_length(about) from external_events where title = 'Too much'), 600,
  'descrizione al massimo 600 caratteri');

select tests.authenticate_as(:'me');
select is((select array[lat, lng] from get_external_events('milano') where title = 'Techno Night'),
  array[45.49, 9.18]::double precision[], 'con locale: le coordinate del locale');
select is((select array[lat, lng] from get_external_events('milano') where title = 'Open air'),
  array[45.47, 9.21]::double precision[], 'senza locale: quelle dell''evento');
select is((select about from get_external_events('milano') where title = 'Techno Night'), 'Una notte lunga',
  'e la descrizione');
select is((select genres from get_external_events('milano') where title = 'Techno Night'), array['Techno', 'House'],
  'e i generi');
reset role;

select * from finish();
rollback;
