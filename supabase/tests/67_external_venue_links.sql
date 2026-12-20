begin;
\ir helpers/setup.psql
select plan(9);

-- Dec 20 2026 (Luca: "tutti i locali si devono vedere"): the venue of every Xceed night must be on the map. A venue
-- not in our catalogue is looked up on Google by the Edge Function, saved as a venue and linked to the venue name.
select tests.make_venue('Justme') as justme \gset

select is(import_external_events('xceed', jsonb_build_array(
  jsonb_build_object('url', 'https://xceed.me/e/1', 'title', 'Xmas Party', 'venue_name', 'Pineta Milano',
    'starts_at', now() + interval '2 days', 'city_slug', 'milano'),
  jsonb_build_object('url', 'https://xceed.me/e/2', 'title', 'Saturday', 'venue_name', 'PINETA milano',
    'starts_at', now() + interval '3 days', 'city_slug', 'milano'),
  jsonb_build_object('url', 'https://xceed.me/e/3', 'title', 'Aira', 'venue_name', 'Gate Milano',
    'starts_at', now() + interval '1 day', 'city_slug', 'milano'),
  jsonb_build_object('url', 'https://xceed.me/e/4', 'title', 'Old', 'venue_name', 'Old Place',
    'starts_at', now() - interval '3 days', 'ends_at', now() - interval '2 days', 'city_slug', 'milano')
)), 4, 'importa');

select is((select array_agg(venue_name order by venue_name) from external_venues_to_locate(25)),
  array['Gate Milano', 'Pineta Milano'], 'da cercare: un locale per nome, solo per le serate in arrivo');
select is((select city_name from external_venues_to_locate(25) limit 1), 'Milano', 'con la città per la ricerca');

select tests.make_venue('Pinetina') as pineta \gset
select is(link_external_venue('milano', 'Pineta Milano', :'pineta'), 2, 'collega le serate di quel locale');
select is((select count(*)::int from external_events where venue_id = :'pineta'), 2, 'tutte e due');
select is(link_external_venue('milano', 'Gate Milano', null), 0, 'un locale non trovato si ricorda lo stesso');
select is((select count(*)::int from external_venues_to_locate(25)), 0, 'e non si cerca di nuovo subito');

select is(import_external_events('xceed', jsonb_build_array(
  jsonb_build_object('url', 'https://xceed.me/e/5', 'title', 'New', 'venue_name', 'Pineta Milano',
    'starts_at', now() + interval '5 days', 'city_slug', 'milano'))), 1, 'una serata nuova');
select is((select venue_id from external_events where title = 'New'), :'pineta'::uuid,
  'trova il locale dal collegamento salvato');

select * from finish();
rollback;
