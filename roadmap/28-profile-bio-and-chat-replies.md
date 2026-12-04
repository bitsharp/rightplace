# 28 — Descrizione del profilo e risposta a un messaggio in chat

Leggi `CLAUDE.md` (principi 1, 5, 6, 7; TDD; i18n; regola ESLint sulle API Intl), le migration del profilo pubblico e della foto (`20261120000600_profile_avatar.sql`, `20261121000200_avatar_linked.sql`: `private.can_see_avatar` / `private.is_linked`), della chat di serata (`20261108000100_night_chat.sql`, `20261115000100_chat_friends_of_friends.sql`), dei DM (`20261124000300_direct_messages.sql`) e della migration del prompt 27 (`20261204000100_…`, già scritta: le funzioni che tocca vanno riprese da lì). Client: `src/features/profile/` (Modifica profilo, header del profilo), `src/features/friends/screens/PublicProfileScreen.tsx`, `src/features/chat/`, `src/features/dm/`.

> **Ruoli e metodo**: architetto → questo piano; `/model sonnet` → TDD (pgTAP prima); architetto → review. Nessuna nuova libreria. Backend con `npx supabase db push`, client con `eas update`. Si esegue **dopo** il prompt 27.

## Decisioni (Luca, 04/12/2026)

| Tema | Decisione |
|---|---|
| Descrizione del profilo | Testo facoltativo, max **150 caratteri** e 4 righe, emoji ammesse. Visibile **come la foto**: a me e a chi ha con me un follow accettato in una delle due direzioni (`private.is_linked`); con un blocco sparisce; sconosciuti e ricerche non la vedono. |
| Risposta a un messaggio | Nella **chat di serata** e nei **DM**: rispondere a un messaggio specifico (scorrimento verso destra sulla bolla o voce "Rispondi" nel menu). Il nuovo messaggio mostra in alto la citazione (@autore + inizio del testo, o "📷 Foto"); tap sulla citazione → scorre al messaggio originale se caricato. |

## Blocco A — Descrizione del profilo (`feat(28): profile bio visible to linked friends`)
- DB (`supabase/migrations/20261204000200_profile_bio_chat_replies.sql`, pgTAP `46_profile_bio.sql` prima):
  - `profiles.bio text check (char_length(bio) <= 150)`; scritta solo con RPC `set_my_bio(p_bio text)` (trim, vuoto → null, max 150 caratteri e 4 righe → `INVALID_BIO`), **non** nel grant di update diretto.
  - La RPC/vista che alimenta il profilo pubblico (`PublicProfileScreen`) restituisce `bio` **solo** se chiamante = utente o `private.is_linked(chiamante, utente)` e nessun blocco; altrimenti null. Mai in `public_profiles`, ricerche, liste amici, notifiche.
  - Il proprio profilo legge la propria bio.
  - pgTAP: limiti, scrittura solo propria, visibilità linked/non linked/pending/blocco, assente da ricerca e `public_profiles`, `11_privacy_contract` verde.
- Client: campo "Descrizione" in Modifica profilo (riga nelle impostazioni o nel form dell'header, con contatore 0/150), header del mio profilo e del profilo pubblico (sotto @handle e fascia/genere), link cliccabili con `LinkedText` esistente. Zod tollerante prima del `db push` (bio opzionale).
- Moderazione: "Segnala utente" esistente copre la bio; nessuna nuova azione.

## Blocco B — Risposta a un messaggio (`feat(28): reply to a chat message`)
- DB (stessa migration, pgTAP `47_chat_replies.sql` prima):
  - `chat_messages.reply_to_id uuid null references chat_messages(id) on delete set null` (stessa room, check via trigger) e `dm_messages.reply_to_id uuid null references dm_messages(id) on delete set null` (stesso thread).
  - RPC di invio (`send_chat_message` / `send_dm` o equivalenti attuali): parametro opzionale `p_reply_to uuid default null` (drop + create se cambia la firma, grant invariati), validato: stesso room/thread, messaggio ancora esistente e visibile al mittente.
  - Lettura: per ogni messaggio `reply_to` = `{id, author_handle, kind, snippet}` (snippet = primi 80 caratteri del testo, null per le foto) **solo se il chiamante può vedere il messaggio citato** (`private.can_see_chat_author_for` nella chat di serata; nei DM il thread stesso); altrimenti `{id, unavailable: true}`. Mai il path della foto citata.
  - Notifica: una risposta a un mio messaggio accoda una push al suo autore (categoria `chat` per la serata, `dm` per i DM — per i DM la push esiste già: non duplicarla), senza testo, mai a se stessi, mai con blocco, coalescente.
  - pgTAP: validazioni, citazione visibile/non visibile, `on delete set null` → "non disponibile", scadenza (cascade/purge) invariata, push, `11_privacy_contract` verde.
- Client:
  - Gesto: scorrimento a destra sulla bolla (react-native-gesture-handler già presente) oltre una soglia → modalità risposta, con haptics; voce "Rispondi" in `MessageActionsSheet` e nel menu dei DM.
  - Composer: barra "Rispondi a @handle" con anteprima e ✕ sopra il campo; invio con `reply_to`.
  - Bolla: citazione compatta in alto (bordo sinistro viola, @autore, snippet o "📷 Foto", "Messaggio non disponibile" se `unavailable`); tap → scroll al messaggio se presente nella lista (con breve evidenziazione), altrimenti nulla.
  - Zod tollerante prima del `db push` (`reply_to` opzionale); se l'invio con `p_reply_to` fallisce perché la RPC è vecchia, mostra l'errore gestito.
- Test: gesto e menu attivano la modalità risposta, barra del composer e ✕, invio con id citato, rendering della citazione (testo, foto, non disponibile), tap → scroll.

## Definition of Done
- [ ] pgTAP prima; bio solo per me e i linked, mai con blocco né in ricerca; risposta valida solo nello stesso room/thread; citazione solo se visibile
- [ ] Bio max 150 caratteri / 4 righe; risposta via gesto e menu in chat di serata e DM
- [ ] IT + EN complete; lint/typecheck/test verdi; `11_privacy_contract` verde
- [ ] Commit: `feat(28): profile bio visible to linked friends`, `feat(28): reply to a chat message` (il backend può stare nel primo o in un commit `feat(28): bio and chat replies backend`)
- [ ] Azioni per Luca: `npx supabase db push`; `eas update`
