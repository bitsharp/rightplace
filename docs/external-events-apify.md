# Serate da Xceed via Apify (dic 2026)

Decisione di Luca (19 dic 2026, "Usa apify"), rischio accettato: le serate dei locali principali di **Milano** e
**Las Palmas** arrivano da Xceed tramite l'attore Apify
[`hypebridge/xceed-events-scraper`](https://apify.com/hypebridge/xceed-events-scraper) e compaiono come riquadri
sopra la griglia dei locali (tab ex Amici), con l'etichetta **DA XCEED**. **SPONSORIZZATA** resta solo per le serate
dei creator che pagano (principio 9): quelle vengono prima.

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
     "getEventDetails": false
   }
   ```
   Costo indicativo: meno di 1 $ al mese (verificare sulla pagina prezzi dell'attore).
2. A run riuscita un **webhook** Apify chiama la Edge Function `external-events-apify` con l'header `x-events-key`.
   La funzione legge il dataset della run (`APIFY_TOKEN`), tiene solo nome, link, orari, nome e coordinate del locale e
   un link immagine, e li scrive con `import_external_events` (solo service role).
3. Il database trova la città dalle coordinate e collega il locale se ha lo stesso nome entro 300 m.
4. L'app legge le prossime serate (14 giorni) con `get_external_events`. Le serate finite da un giorno vengono
   cancellate ogni notte (`purge-external-events`).

## Azioni manuali (Luca)

1. Token Apify: console Apify → Settings → API & Integrations → copia il Personal API token.
2. Secret della funzione (scegli una chiave lunga a caso per `EXTERNAL_EVENTS_KEY`):
   ```bash
   supabase secrets set APIFY_TOKEN=... EXTERNAL_EVENTS_KEY=...
   supabase functions deploy external-events-apify --no-verify-jwt
   ```
3. Apify → attore `hypebridge/xceed-events-scraper` → **Create task** con l'input sopra → **Schedule** giornaliero
   (es. 05:00).
4. Nella Task → **Integrations → Webhook**: evento _Run succeeded_, URL
   `https://<progetto>.supabase.co/functions/v1/external-events-apify`, header `x-events-key: <la stessa chiave>`
   (payload di default: contiene `resource.defaultDatasetId`).
5. Prima prova a mano: lancia la Task, poi controlla `select title, venue_name, venue_id, image_url from external_events;`.
   In alternativa, con una run già finita: `curl -X POST <url funzione> -H "x-events-key: ..." -d '{}'` legge l'ultima
   run riuscita dell'attore.

## Interruttore

- Spegnere per tutti, subito: `update private.feature_flags set enabled = false where name = 'external_events';`
- Cancellare i dati: `delete from public.external_events;`
