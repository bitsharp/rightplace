# 27 — Like ai commenti, risposte ai commenti e like nella chat (stile Instagram)

Leggi `CLAUDE.md` (principi 1, 5, 6, 7; TDD; i18n), il riferimento di Luca `design/restyle/2026-12-comments-reference.png` (commenti Instagram: cuore su ogni commento, "1 like" con l'avatar di chi l'ha messo, "Rispondi", risposte rientrate con "Nascondi risposte"), le migration `20261109000100_posts_feed.sql` e `20261124000200_post_activity.sql` (commenti, like dei post, `get_post_likers`, notifiche), `20261108000100_night_chat.sql` e `20261115000100_chat_friends_of_friends.sql` (messaggi, `private.can_see_chat_author_for`, Realtime), `20261114000100_notifications.sql` + `20261121000100_feedback_support.sql` (coda, categorie, coalescenza) e i componenti `src/features/posts/components/CommentsSheet.tsx`, `CommentActions.tsx`, `PostLikers.tsx`, `src/features/chat/components/MessageList.tsx`, `MessageActionsSheet.tsx`.

> **Ruoli e metodo**: architetto → questo piano; `/model sonnet` → TDD (pgTAP prima); architetto → review. Nessuna nuova libreria. Backend con `npx supabase db push`, client con `eas update`.

## Decisioni (architetto, 04/12/2026, su richiesta di Luca)

| Tema | Decisione |
|---|---|
| Like ai commenti | Cuore su ogni commento e risposta del feed (post e storie). Sotto il commento: avatar di chi ha messo like (il più recente, preferendo chi è "linked" con me) + "N like"; tap → elenco di chi ha messo like. |
| Risposte | **Un solo livello** come Instagram: "Rispondi" su un commento o su una risposta crea una risposta al commento principale con `@handle` precompilato. Risposte rientrate sotto il commento, chiuse di default: "Mostra N risposte" / "Nascondi risposte". |
| Like nella chat | Nella **chat di serata**: like (cuore) su ogni messaggio, foto e testo, con doppio tap sulla foto o dal menu del messaggio; sotto la bolla avatar di chi ha messo like + numero; tap → elenco. I DM restano solo testo, nessun like (fuori ambito). |
| Chi vede chi ha messo like | Chi può vedere il commento/messaggio (stesse regole di oggi). Elenco con @handle; **foto solo se linked** (principio 1, via `avatar-urls`), altrimenti iniziale. Chi è bloccato con me non compare mai. |
| Durata | Segue il contenuto: like e risposte spariscono con il post (7 giorni) o con la chat (2 giorni) per cascade. |
| Notifiche | Risposta a un mio commento → push (categoria `feed`); like a un mio commento → push coalescente (`feed`); like a un mio messaggio in chat → push coalescente (`chat`). Mai a se stessi, mai con blocco, rispettano le preferenze. Testi IT/EN senza il contenuto del commento. |

## 1. Database — `supabase/migrations/20261204000100_comment_likes_replies_chat_likes.sql` (pgTAP prima: `supabase/tests/44_comment_likes_replies.sql`, `45_chat_message_likes.sql`)

- `post_comments.parent_id uuid null references post_comments(id) on delete cascade` + check/trigger: il parent deve essere un commento **principale** (parent_id null) dello **stesso post**. Indice `(parent_id, created_at)`.
- `public.post_comment_likes (comment_id fk cascade, user_id fk profiles cascade, created_at, pk (comment_id, user_id))`.
- `public.chat_message_likes (message_id fk chat_messages cascade, room_id fk chat_rooms cascade, user_id fk profiles cascade, created_at, pk (message_id, user_id))`; `room_id` copiato dal messaggio da un trigger (serve al filtro Realtime).
- RLS su entrambe: nessuna scrittura diretta (revoke); select di `chat_message_likes` solo per chi può vedere il messaggio (stessa regola dei messaggi, per Realtime); `post_comment_likes` nessuna select diretta.
- RPC (`security definer`, `COMMENT ON FUNCTION` con la garanzia):
  - `add_post_comment` esteso con `p_parent_id uuid default null` (drop + create se cambia la firma; mantieni grant; stesse regole di visibilità del post; risposta a una risposta → normalizza al commento principale). Una risposta notifica l'autore del commento principale (e non l'autore del post due volte).
  - `get_post_comments` esteso (drop + create): per ogni commento `parent_id, like_count, liked_by_me, reply_count`, e `top_liker` (`{user_id, handle}` del like più recente visibile al chiamante, preferendo un utente `private.is_linked` con me; null se nessuno). Esclude utenti bloccati con me ovunque (autori, liker).
  - `set_post_comment_like(p_comment_id uuid, p_liked boolean)`: solo se posso vedere il post; idempotente.
  - `get_post_comment_likers(p_comment_id uuid, p_before timestamptz default null, p_limit int default 50)`: `user_id, handle, created_at`, solo se posso vedere il commento, esclusi i bloccati.
  - `set_chat_message_like(p_message_id uuid, p_liked boolean)`: solo membro della room che può vedere l'autore del messaggio (`private.can_see_chat_author_for`), room non scaduta.
  - Lettura messaggi chat (RPC o vista esistente usata dal client): aggiungi `like_count, liked_by_me, top_liker` per messaggio con le stesse regole di visibilità (liker visibili secondo `can_see_chat_author_for`, esclusi i bloccati). Se il client legge `chat_messages` direttamente via RLS, aggiungi una RPC `get_chat_message_likes(p_room uuid, p_message_ids uuid[])` che restituisce i conteggi e il top liker in un colpo solo.
  - `get_chat_message_likers(p_message_id uuid, …)`: come per i commenti.
- Realtime: `chat_message_likes` nella publication (guardato), così le bolle si aggiornano.
- Notifiche: nuove `kind` nella coda (`comment_reply`, `comment_like`, `chat_like`) con `group_key` per coalescenza (`comment:<id>`, `chatlike:<room>`), testi IT/EN nel dispatcher (`create or replace` dall'ultima definizione, cambiando solo il necessario), deep link al post (`rightplace://post/<id>?comment=<id>`) o alla chat della serata.
- Purge: niente di nuovo (cascade dai contenuti già purgati). Cancellazione account: cascade.
- Moderazione: le risposte sono commenti (`report('comment', …)` già valido).
- pgTAP: parent stesso post e solo principale; risposta a risposta normalizzata; like idempotente; conteggi e `liked_by_me`; `top_liker` preferisce linked e non mostra bloccati; chi non vede il post non può mettere like né leggere i liker; chat: solo membri che vedono l'autore, room scaduta rifiutata, RLS di `chat_message_likes` per Realtime; notifiche accodate (non a se stessi, non con blocco, preferenze); cascade alla scadenza; `11_privacy_contract` e test esistenti verdi.
- Rigenera `src/lib/database.types.ts`.

## 2. Client — commenti del feed (`feat(27): comment likes and replies`)
- `CommentsSheet` / riga commento in stile riferimento: avatar autore, `@handle` in grassetto + testo, sotto "13 h · Rispondi" (tempo relativo **senza** `Intl.RelativeTimeFormat`: chiavi i18n come in `src/features/usage/domain/format.ts`), cuore a destra (pieno viola se `liked_by_me`, haptics), riga like "avatar piccolo + cuore + N like" (`top_liker`, foto se linked via `useAvatarUrls`, iniziale altrimenti) tappabile → foglio elenco liker (riusa `PostLikers` generalizzato). Doppio tap sul commento = like.
- Risposte: rientrate sotto il principale, "Mostra N risposte" / "Nascondi risposte"; "Rispondi" mette il composer in modalità risposta con `@handle ` precompilato e una barra "Stai rispondendo a @handle ✕".
- Aggiornamento ottimistico di like e conteggi; invalidazione dopo l'invio della risposta.
- Vale ovunque si apre `CommentsSheet` (feed, pagina post, storie).
- Deep link della notifica: apre il post con il commento evidenziato (riusa il meccanismo `comment_id` di `post/[id]`).

## 3. Client — like nella chat di serata (`feat(27): likes on night chat messages`)
- Doppio tap su una foto (animazione cuore, haptics) e voce "Mi piace / Non mi piace più" nel menu del messaggio (`MessageActionsSheet`) per testo e foto.
- Sotto la bolla: avatar del top liker + cuore + numero (se > 0), tap → foglio con l'elenco dei liker (stesso componente del punto 2).
- Aggiornamento ottimistico + Realtime su `chat_message_likes` filtrato per `room_id`.

## Test (scritti prima)
- Dominio: raggruppamento commenti/risposte, normalizzazione della risposta a una risposta, testo della riga like.
- Componenti: cuore su/giù con conteggio, riga like con avatar/iniziale, elenco liker, "Mostra/Nascondi risposte", modalità risposta del composer, doppio tap.
- Chat: doppio tap sulla foto, voce del menu, aggiornamento da Realtime.
- Integrazione: like a un commento, risposta, like a una foto in chat.

## Definition of Done
- [ ] pgTAP prima; nessuna scrittura diretta; visibilità e blocchi rispettati; foto dei liker solo se linked
- [ ] Un livello di risposte; like ai commenti e ai messaggi della chat di serata con avatar del liker
- [ ] Notifiche coalescenti, senza contenuto, nel rispetto delle preferenze
- [ ] IT + EN complete; nessuna API Intl vietata; lint/typecheck/test verdi; `11_privacy_contract` verde
- [ ] Commit: `feat(27): comment likes, replies and chat likes backend`, `feat(27): comment likes and replies`, `feat(27): likes on night chat messages`
- [ ] Azioni per Luca: `npx supabase db push`; `npx supabase functions deploy send-push --no-verify-jwt` solo se cambia; `eas update`
