# Video in chat, post e storie

Biglietto Miro (dic 2026): "poter mettere in chat e nelle storie, video" e "video e foto compaiano nel feed e possano essere visualizzati cliccando dentro uno e andando avanti a scrollare".

## Modello

- Un video è un file media come una foto: stesse colonne (`posts.photo_path`, `chat_messages.photo_path` con `kind = 'photo'`), stessi bucket privati (`posts`, `chat-photos`), stesse RPC di visibilità e stessi URL firmati dalle Edge Function `post-photo-urls` e `chat-photo-urls`, stessi job di cancellazione (7 giorni post, 2 giorni chat).
- Cambia solo la forma del file accettata da `create_post` e `send_chat_message`: `<mio id>/<uuid>.jpg|mp4|mov` (migration `20261217000300_videos.sql`). I bucket accettano `video/mp4` e `video/quicktime` fino a 50 MB (limite di upload del piano Free).
- Il client distingue un video da una foto dall'estensione del path nell'URL firmato (`isVideoUri`), mai dalla query string.
- Un post video non viene copiato nella chat della serata (un solo upload).

## Privacy (principio 3)

- Solo dalla galleria (picker di sistema, nessun permesso; `RECORD_AUDIO` resta bloccato, nessun microfono).
- Prima dell'upload `stripVideoMetadata` rinomina in `free` e azzera i box di metadati (`udta`, `meta`, `uuid`) in cima al file, in `moov` e in ogni `trak`: lì i telefoni scrivono la posizione (Android `©xyz`, iOS ISO 6709, XMP). Stessa lunghezza, nessun offset spostato, fotogrammi intatti. Un file che non è MP4/MOV viene rifiutato (`INVALID_VIDEO`).
- Massimo 60 secondi (su iOS l'editor di sistema taglia e ricomprime in H.264 720p) e 50 MB (`VIDEO_TOO_BIG`).
- Nessun salvataggio sul telefono: expo-video riproduce in streaming dall'URL firmato.

## Riproduzione

- `VideoClip` (expo-video): nelle liste (feed, griglia, chat) il primo fotogramma fermo con il simbolo play; nelle storie parte solo quella sullo schermo (muta); nel viewer a schermo intero parte con l'audio solo la pagina aperta.
- Il viewer del feed scorre tra foto e video dei post caricati e chiede la pagina successiva del feed vicino alla fine.
- expo-video è un modulo nativo: serve una nuova build. Su una build vecchia raggiunta da `eas update` il modulo manca e `VideoClip` mostra "Aggiorna l'app per vedere i video" invece di andare in crash.

## Moderazione

Il filtro automatico del prompt 16 non è ancora attivo per nessun media: quando verrà fatto dovrà coprire anche i video (o almeno un fotogramma).
