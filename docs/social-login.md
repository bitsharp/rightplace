# Accesso con Google e con Apple (prompt 29)

Decisione di Luca dell'11/12/2026. Email + password resta com'è (con Turnstile).

## Come funziona

- **Google (iOS e Android)**: `supabase.auth.signInWithOAuth({ provider: 'google', skipBrowserRedirect: true })` dà l'URL; l'app lo apre con `expo-web-browser.openAuthSessionAsync` (sessione di autenticazione di sistema, PKCE) e al ritorno su `rightplace://auth/callback?code=…` scambia il codice con `exchangeAuthCode` (che registra `log_login`).
- **Apple (solo iOS, nativo)**: `expo-apple-authentication` con nonce casuale; ad Apple va l'hash SHA-256 (`expo-crypto`), a Supabase (`signInWithIdToken`) il nonce in chiaro. Si chiede solo lo scope `EMAIL`, mai nome e cognome. Poi `log_login`.
- **Annullamento** (chiudo la finestra o il foglio Apple): nessun messaggio. Errori veri: `errors:auth.SOCIAL_FAILED` (o `NETWORK` / `RATE_LIMITED`).
- **Build vecchie**: `hasNativeModule` (`requireOptionalNativeModule`) controlla `ExpoWebBrowser` e `ExpoAppleAuthentication`; se mancano (es. `eas update` su una build senza i moduli) i bottoni e la nota legale non compaiono e `expo-web-browser` non viene nemmeno importato. Il form email resta.
- **Callback idempotente**: se il deep link `auth/callback?code=…` arriva anche dopo che l'auth session ha già scambiato il codice (succede su Android), lo scambio fallisce ma una sessione esiste: l'app va alla home, senza schermata "link non valido".

## Privacy

- Nessun dato del provider (nome, foto, metadati) viene letto o scritto in `profiles`: l'identità pubblica resta l'@handle. L'email resta solo in Supabase Auth.
- Dopo il primo accesso social l'utente passa dallo stesso onboarding degli altri (consenso, età ≥ 18, genere, @handle) grazie alle guardie del `RootNavigator`.
- **Consenso a termini e privacy, uguale per tutti** (decisione di Luca, 11/12/2026): la nota sotto i bottoni resta un'informativa, il consenso vero è il **primo passo dell'onboarding** (`/consent`, casella obbligatoria, `accept_terms`). Vale anche per chi era già registrato (una volta sola) e di nuovo a ogni cambio di `TERMS_VERSION`. Dettagli in `docs/profile.md`, sezione "Consenso a termini e privacy".
- Google: Supabase richiede di suo gli scope `openid email profile`; il client non legge mai i metadati restituiti.
- **Stessa email di un account email + password**: Supabase collega le identità se l'email è verificata. Nessuna logica nel client.

## Passi manuali per Luca

1. **Google Cloud Console**: schermata di consenso OAuth (tipo esterno, scope `openid` + `email`); credenziale **ID client OAuth "Applicazione web"** con URI di reindirizzamento autorizzato `https://<project-ref>.supabase.co/auth/v1/callback`.
2. **Supabase → Authentication → Providers → Google**: abilita, incolla Client ID e Client Secret.
3. **Supabase → Authentication → URL Configuration → Redirect URLs**: assicurati che ci sia `rightplace://auth/callback` (e `rightplace://**` se già usato): è lo stesso dei link email.
4. **Apple Developer → Identifiers → App ID** `it.bitsharp.rightplace`: abilita la capability **Sign in with Apple** (EAS può farlo alla build se ha le credenziali; altrimenti a mano).
5. **Supabase → Providers → Apple**: abilita; in "Client IDs" (authorized client ids) metti il **bundle identifier** `it.bitsharp.rightplace`; per il solo login nativo non servono chiave e secret.
6. **Build** (le lancia Luca, non Claude): `npx expo-doctor`, `npx expo prebuild --no-install`, `eas build:list` (quota), poi **build iOS cloud** (preview) e **Android locale** (`eas build --platform android --local`).
7. Finché la nuova build non è installata i bottoni non compaiono sulle build vecchie (vedi sopra): `eas update` sulle build vecchie non si rompe.
