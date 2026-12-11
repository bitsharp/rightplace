# 29 — Accesso con Google e con Apple

Leggi `CLAUDE.md` (principi 1, 8, 9; stack: Supabase Auth, Turnstile; budget EAS; TDD; i18n), `src/features/auth/` (api con `withLoginLog`, `exchangeAuthCode`, schermate di accesso), `app/auth/callback.tsx`, `src/lib/deepLinks.ts` (`authCallbackUrl`), `RootNavigator` (guardie di onboarding: profilo, età ≥ 18, handle), `docs/usage-log.md` (`log_login`), `app.config.ts`.

> **Ruoli e metodo**: architetto → questo piano; `/model sonnet` → TDD; architetto → review. **Nuove dipendenze native approvate da Luca (11/12/2026)**: `expo-web-browser`, `expo-apple-authentication` (+ `expo-crypto` già presente). Richiedono **una nuova build** (iOS cloud + Android locale): la lancia Luca, non Claude. Nessuna migration.

## Decisioni di Luca (11/12/2026)

| Tema | Decisione |
|---|---|
| Google | "Continua con Google" su iOS e Android con la sessione di autenticazione di sistema (`expo-web-browser.openAuthSessionAsync`) e Supabase OAuth con PKCE; ritorno su `authCallbackUrl()`. |
| Apple | "Continua con Apple" **solo su iOS**, nativo (`expo-apple-authentication`) → `supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce })` con nonce SHA-256 (`expo-crypto`). Obbligatorio per la linea guida App Store 4.8. |
| Email + password | Resta com'è (con Turnstile). |

## Regole di privacy e prodotto
- **Nessun dato del provider entra nel profilo pubblico**: non si copiano nome, cognome né foto di Google/Apple in `profiles` (principio 1: identità = @handle scelto o generato). L'email resta solo in Supabase Auth come oggi. Nessuno scope oltre `openid email` (Google: niente `profile` se Supabase lo consente; in ogni caso i metadati non vengono letti dal client).
- Dopo il primo accesso social l'utente passa **dallo stesso onboarding** degli altri: età (≥ 18, principio 8), genere, consenso privacy/termini, handle. Le guardie del `RootNavigator` restano la fonte di verità.
- `log_login` registrato una volta per ogni accesso riuscito (Google, Apple), come per email.
- Stessa email con account email+password: Supabase collega le identità se l'email è verificata; nessuna logica nel client. Documentalo.
- Annullamento dell'utente (chiude la finestra/foglio Apple) → nessun errore mostrato; errori veri → messaggio tipizzato IT/EN (`SOCIAL_CANCELLED` silenzioso, `SOCIAL_FAILED`).

## 1. Dipendenze e configurazione (`chore(29): add web browser and Apple authentication`)
- `npx expo install expo-web-browser expo-apple-authentication`.
- `app.config.ts`: plugin `expo-apple-authentication`, `ios.usesAppleSignIn: true`. Nessuna chiave nel repo.
- `CLAUDE.md` riga stack auth aggiornata dall'architetto.
- Mock jest per i due moduli in `jest.setup` (o mock ai confini nei test).

## 2. Client (`feat(29): sign in with Google and Apple`)
- `src/features/auth/social.ts`: `signInWithGoogle()` → `supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: authCallbackUrl(), skipBrowserRedirect: true } })` → `WebBrowser.openAuthSessionAsync(url, redirect)` → se `success` estrai `code` dall'URL e riusa `exchangeAuthCode` (che registra già il login); `cancel`/`dismiss` → `SOCIAL_CANCELLED`. `signInWithApple()` (solo iOS, `isAvailableAsync`) → nonce casuale, hash SHA-256 nel `nonce` della richiesta Apple, `signInWithIdToken` con il nonce in chiaro, poi `log_login`. Errori tipizzati.
- UI: nella schermata di accesso e in quella di registrazione, sopra o sotto il form, separatore "oppure" e i bottoni **"Continua con Apple"** (solo iOS, `AppleAuthenticationButton` ufficiale, stile nero/bianco richiesto da Apple; altezza 56, radius coerente) e **"Continua con Google"** (bottone secondario con il logo "G" multicolore in SVG come da linee guida Google; testo IT/EN). Consenso privacy/termini: stessa nota legale già presente vicino ai bottoni ("Continuando accetti…").
- `WebBrowser.maybeCompleteAuthSession()` dove serve (web) — innocuo su mobile.
- Il callback `app/auth/callback.tsx` continua a gestire anche i link email; verificare che un `code` arrivato via deep link dopo un'auth session già scambiata non produca errori doppi (idempotenza / ignorare se già loggato).
- Test: Google successo → `exchangeAuthCode` con il code; annullamento → nessun errore visibile; errore → messaggio; Apple successo → `signInWithIdToken` con nonce, `log_login`; Apple non disponibile/Android → bottone assente; nessun dato del provider scritto nel profilo; dopo il login il nuovo utente va all'onboarding (integrazione con `RootNavigator`).

## 3. Documentazione — `docs/social-login.md` con i passi manuali per Luca
1. **Google Cloud Console**: schermata di consenso OAuth (tipo esterno, scope `openid` + `email`), credenziale **ID client OAuth "Applicazione web"** con URI di reindirizzamento autorizzato `https://<project-ref>.supabase.co/auth/v1/callback`.
2. **Supabase → Authentication → Providers → Google**: abilita, incolla Client ID e Client Secret.
3. **Supabase → Authentication → URL Configuration → Redirect URLs**: assicurati che ci sia `rightplace://auth/callback` (e `rightplace://**` se già usato) — è lo stesso dei link email.
4. **Apple Developer → Identifiers → App ID dell'app**: abilita la capability **Sign in with Apple** (EAS può farlo alla build se ha le credenziali; altrimenti a mano).
5. **Supabase → Providers → Apple**: abilita; in "Client IDs" (authorized client ids) metti il **bundle identifier** dell'app iOS; per il solo login nativo non servono chiave e secret.
6. **Build**: `npx expo-doctor`, `npx expo prebuild --no-install`, `eas build:list` (quota), poi **build iOS cloud** (preview) e **Android locale** (`eas build --platform android --local`): le lancia Luca.
7. Finché la nuova build non è installata, i bottoni non compaiono sulle build vecchie: il client verifica che i moduli nativi esistano (`expo-modules-core` `requireOptionalNativeModule` o try/catch sull'import) e nasconde i bottoni, così `eas update` sulle build vecchie non si rompe.

## Definition of Done
- [ ] Google su iOS e Android, Apple su iOS, email invariata
- [ ] Nessun dato del provider nel profilo; onboarding (età ≥ 18, handle) uguale per tutti; `log_login` registrato
- [ ] Bottoni nascosti sulle build senza i moduli nativi (nessun crash con `eas update`)
- [ ] IT + EN; lint/typecheck/test verdi
- [ ] `docs/social-login.md` con i passi manuali
- [ ] Commit: `chore(29): add web browser and Apple authentication`, `feat(29): sign in with Google and Apple`
