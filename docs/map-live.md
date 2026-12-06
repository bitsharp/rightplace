# Mappa in tempo reale (prompt 29)

Quando un amico dichiara (o cambia, o annulla) la serata e ho la mappa aperta, la mappa si ricarica da sola.

## Come funziona

1. Un trigger su `public.declarations` (`private.ping_map_followers`) scrive una riga in `public.map_pings` per ogni
   **follower accettato** del dichiarante: stessa regola della vista amici di `get_city_map` (follow `accepted`, nessun
   blocco, account non cancellato, mai il dichiarante stesso).
2. Il client (`useMapLiveRefresh`, in `src/features/map/`) ascolta via Realtime gli INSERT di `map_pings` filtrati su
   `user_id = me` e, dopo 1,5 s di quiete (debounce), invalida le query `get_city_map` (generale e amici).
3. Chi e dove lo decide sempre `get_city_map`: il ping non porta niente.

## Privacy

- `map_pings` ha solo `id, user_id, created_at`: nessun locale, amico o intento. `declarations` resta illeggibile ai client.
- RLS: ognuno legge solo i propri ping (Realtime applica la stessa policy per sottoscrittore). I client non possono
  scrivere né cancellare.
- Un ping dice a B che "qualcosa è cambiato" tra le persone che B già segue: non rivela nulla che B non potrebbe già
  leggere con `get_city_map`. Un follow `pending`, un blocco o un account cancellato non ricevono ping.
- Dedup: al massimo un ping ogni 5 s per destinatario. Annullare una dichiarazione già scaduta (job di pulizia) non
  manda ping; cambiare solo `updated_at` neppure.
- Purge: job pg_cron `purge-map-pings` ogni 10 minuti, cancella i ping più vecchi di 10 minuti.

## Client

- Attivo solo con la schermata mappa a fuoco (include la mappa a schermo intero, che è un Modal della stessa schermata),
  app in primo piano e sessione presente; si disiscrive al blur, al background e al logout, annullando la ricarica in attesa.
- Rete di sicurezza già esistente: poll di 60 s con la mappa a fuoco (`CITY_MAP_REFETCH_MS`) e ricarica al ritorno in
  primo piano (`src/lib/queryFocus.ts`).
- Prima del `db push` la tabella non esiste: la sottoscrizione dà `CHANNEL_ERROR`, il client scrive un log
  (`console.warn`) e resta il solo poll. Nessun crash, nessun retry.

## Da fare (Luca)

`supabase db push` per applicare `20261206000100_map_pings.sql`. In Supabase la tabella è aggiunta alla publication
`supabase_realtime` dalla migration stessa; controllare in Database > Replication che `map_pings` sia presente.
