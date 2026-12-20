# Serate da Xceed via Apify (dic 2026)

Decisione di Luca (19 dic 2026, "Usa apify"), rischio accettato: le serate dei locali principali di **Milano** e
**Las Palmas** arrivano da Xceed tramite l'attore Apify
[`hypebridge/xceed-events-scraper`](https://apify.com/hypebridge/xceed-events-scraper) e compaiono come riquadri
sopra la griglia dei locali (tab ex Amici), con l'etichetta **DA XCEED**. **SPONSORIZZATA** resta solo per le serate
dei creator che pagano (principio 9): quelle vengono prima.

Dal 20 dic 2026 (Luca):

- ogni locale con serate Xceed in arrivo è un **pallino viola sulla mappa** (stesso colore dei punti caldi) (sotto i punti caldi, mai numeri): un
  tocco apre il **dettaglio del locale** sulla sua prima serata;
- un riquadro della striscia eventi riporta alla **mappa**, che mostra il locale e poi ne apre il dettaglio, come una
  card del carosello; il link a Xceed sta nel dettaglio;
- nel dettaglio del locale la **locandina** della serata è la prima foto (si vede intera), la foto del locale segue da
  scorrere; sotto le fasce c'è la scheda **"La serata · da Xceed"**: orari, generi musicali, line-up (solo nomi),
  qualche riga di descrizione, link "Apri su Xceed";
- una serata il cui locale non è nel nostro catalogo ha una sua pagina (`/xceed/[id]`) con gli stessi dati.

Se il locale non è nel nostro catalogo, dopo ogni importazione la funzione lo **cerca su Google Places** (Text Search
"nome locale + città", 1 risultato, al massimo 25 ricerche per importazione), lo salva come locale normale
(`upsert_search_place`) e ricorda il collegamento nome Xceed → locale (`private.external_venue_links`), così il giorno
dopo non lo cerca di nuovo. Un nome non trovato si ricorda e si riprova dopo 25 giorni. Serve il secret
`GOOGLE_PLACES_API_KEY` (lo stesso di `places-sync`): senza, la ricerca non parte. Costo: pochi centesimi al giorno.

Altrimenti il locale si trova vicino alle coordinate dell'evento oppure, se l'attore non le dà, dal **nome**: uguale o contenuto
nell'altro a parole intere ("Alcatraz" in "Alcatraz Milano"), ignorando maiuscole e accenti, mai con un nome più corto
di 5 lettere. Una serata senza locale e senza coordinate resta solo nella striscia.

## Rischi

- Xceed non autorizza lo scraping né il riuso dei suoi contenuti: possibili richieste di rimozione. Le immagini non
  sono nostre (si salva solo il link, mai una copia).
- Il formato dell'output dell'attore non documenta il campo immagine: il parser
  (`supabase/functions/_shared/xceed/events.ts`) prova `coverUrl`, `imageUrl`, `image`, `coverImage`, `poster`,
  `flyer`, `images[0]`. Senza immagine il riquadro mostra solo testo.

## Come funziona

1. Su Apify gira **una Task** dell'attore con questo input, una volta al giorno (Schedule):
   ```json
   {
     "startUrls": [
       { "url": "https://xceed.me/en/milano/events" },
       { "url": "https://xceed.me/en/las-palmas-de-gran-canaria/events" }
     ],
     "maxEvents": 150,
     "getEventDetails": true
   }
   ```
   `getEventDetails: true` (dal 20 dic) apre la pagina di ogni evento: servono le **coordinate** (per la mappa),
   la **descrizione** e la **line-up**. Costa di più e dura di più della sola lista: controllare il costo della prima
   run sulla pagina prezzi dell'attore.
2. A run riuscita un **webhook** Apify chiama la Edge Function `external-events-apify` con l'header `x-events-key`.
   La funzione legge il dataset della run (`APIFY_TOKEN`), tiene solo nome, link, orari, nome e coordinate del locale,
   un link immagine, generi musicali (max 6), nomi della line-up (max 12) e la descrizione senza HTML (max 600
   caratteri), e li scrive con `import_external_events` (solo service role).
3. Il database trova la città dalle coordinate e collega il locale se ha lo stesso nome entro 300 m.
4. L'app legge le prossime serate (14 giorni) con `get_external_events`. Le serate finite da un giorno vengono
   cancellate ogni notte (`purge-external-events`).

## Azioni manuali (Luca)

1. Token Apify: console Apify → Settings → API & Integrations → copia il Personal API token.
2. Secret della funzione (scegli una chiave lunga a caso per `EXTERNAL_EVENTS_KEY`):
   ```bash
   supabase secrets set APIFY_TOKEN=... EXTERNAL_EVENTS_KEY=...   # GOOGLE_PLACES_API_KEY c'è già (places-sync)
   supabase functions deploy external-events-apify --no-verify-jwt
   ```
3. Apify → attore `hypebridge/xceed-events-scraper` → **Create task** con l'input sopra → **Schedule** giornaliero
   (es. 05:00).
4. Nella Task → **Integrations → Webhook**: evento _Run succeeded_, URL
   `https://<progetto>.supabase.co/functions/v1/external-events-apify`, header `x-events-key: <la stessa chiave>`
   (payload di default: contiene `resource.defaultDatasetId`).
5. Prima prova a mano: lancia la Task, poi controlla
   `select title, venue_name, venue_id, lat, image_url, genres from external_events;`. Se `image_url` è sempre vuoto
   l'attore chiama il campo immagine in un altro modo: dirlo a Claude con un esempio di elemento del dataset.
   In alternativa, con una run già finita: `curl -X POST <url funzione> -H "x-events-key: ..." -d '{}'` legge l'ultima
   run riuscita dell'attore.

## Rilascio automatico

La GitHub Action `release` (al merge su `main`), dopo un deploy di `external-events-apify`, chiama la funzione da sola:
rilegge l'ultima run riuscita di Apify e cerca su Google i locali mancanti. Serve il secret GitHub
`EXTERNAL_EVENTS_KEY` (GitHub → Settings → Secrets and variables → Actions), con lo stesso valore del secret Supabase;
senza, il passo si salta con un avviso. Per lanciarla a mano: Actions → release → Run workflow → *reimport_events*.
Un errore in questo passo non blocca l'`eas update`.

## Interruttore

- Spegnere per tutti, subito: `update private.feature_flags set enabled = false where name = 'external_events';`
- Cancellare i dati: `delete from public.external_events;`
