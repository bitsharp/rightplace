# Vibe Events nella pagina del locale (Miro, dic 2026)

La pagina di un locale mostra, se Vibe Events ne ha una, la serata del locale: **tipo di serata** (categoria e vibe),
titolo, data, **foto specifica** solo se l'evento ne ha una, e il link alla pagina dell'evento (citarla è richiesto).

## Come funziona il connettore

- Server MCP pubblico `https://www.vibeevents.it/mcp` (Streamable HTTP, solo POST, nessuna chiave, solo Milano).
  Tool: `search_events`, `get_event`, `list_taxonomy`, `search` (id/titolo/url), `fetch` (testo completo per id).
- Limite: 60 richieste di burst, 2 al secondo; oltre risponde 429 con `Retry-After`. Il catalogo si rigenera 2 volte al giorno.
- La Edge Function `venue-vibe-events` (autenticata) cerca il **nome del locale** con `search`, legge fino a 3 risultati
  con `fetch` e tiene il primo che nomina il locale. Risposta in cache 6 ore in `venue_vibe_events` (solo service role).
  Gli spot non vengono mai cercati: sono luoghi privati scritti dagli utenti. Nessun dato utente lascia il server.
- Se Vibe Events non risponde, si usa la cache vecchia; la pagina non si rompe mai.

## Perché è spento

I termini di Vibe Events (§6) dicono che i contenuti degli eventi (degli organizzatori) non si possono copiare o
riutilizzare senza autorizzazione. Interruttore solo UI: `EXPO_PUBLIC_VIBE_EVENTS_ENABLED` (default `false`).
Per accenderlo: autorizzazione scritta da Vibe Events (info@vibeevents.it), poi `true` nell'ambiente EAS ed `eas update`.

## Da verificare all'accensione

Dal container di sviluppo il dominio era bloccato: il formato esatto delle risposte di `search`/`fetch` non è stato
provato dal vivo. Il parser (`supabase/functions/_shared/vibe/events.ts`) legge il formato standard dei connettori
(`{results:[{id,title,url}]}` e `{id,title,text,url,metadata}`) in modo difensivo. Prima di accendere: deploy della
funzione, una chiamata di prova su un locale noto e, se serve, adattare i nomi dei campi in `parseEvent`.
