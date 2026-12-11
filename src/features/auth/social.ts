import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';

import { authCallbackUrl } from '@/lib/deepLinks';

import { exchangeAuthCode, googleAuthUrl, hasSession, signInWithAppleToken } from './api';
import type { AuthErrorCode } from './domain/authErrors';
import { authCodeFromUrl, type SocialErrorCode } from './domain/socialAuth';

export type SocialOutcome = { ok: true } | { ok: false; error: SocialErrorCode };

const CANCELLED: SocialOutcome = { ok: false, error: 'SOCIAL_CANCELLED' };
const FAILED: SocialOutcome = { ok: false, error: 'SOCIAL_FAILED' };

// Only network and rate-limit errors say something useful to the person; the rest is a generic social failure.
function failure(error: AuthErrorCode): SocialOutcome {
  const keep = error === 'NETWORK' || error === 'RATE_LIMITED';
  return { ok: false, error: keep ? error : 'SOCIAL_FAILED' };
}

// Perché require pigro: su una build senza il modulo nativo expo-web-browser lancia già all'import.
// Chi chiama arriva qui solo dopo `hasNativeModule('ExpoWebBrowser')`.
async function openGoogleSession(url: string): Promise<string | null | 'cancelled'> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const WebBrowser: typeof import('expo-web-browser') = require('expo-web-browser');
  const result = await WebBrowser.openAuthSessionAsync(url, authCallbackUrl());
  if (result.type !== 'success') return 'cancelled';
  return authCodeFromUrl(result.url);
}

async function finishGoogle(code: string): Promise<SocialOutcome> {
  const exchanged = await exchangeAuthCode(code);
  if (exchanged.ok) return { ok: true };
  // The same deep link may already have been exchanged by the callback route: the session is there.
  if (await hasSession()) return { ok: true };
  return failure(exchanged.error);
}

export async function signInWithGoogle(): Promise<SocialOutcome> {
  try {
    const started = await googleAuthUrl();
    if (!started.ok) return failure(started.error);
    const code = await openGoogleSession(started.url);
    if (code === 'cancelled') return CANCELLED;
    return code ? await finishGoogle(code) : FAILED;
  } catch (thrown) {
    console.warn('google sign-in failed', thrown);
    return FAILED;
  }
}

async function askApple(): Promise<{ token: string; nonce: string } | null> {
  const nonce = Crypto.randomUUID();
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce);
  // EMAIL only: the name Apple would return never enters the app (identity = @handle).
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
    nonce: hashed,
  });
  return credential.identityToken ? { token: credential.identityToken, nonce } : null;
}

function isAppleCancellation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { code?: unknown }).code === 'ERR_REQUEST_CANCELED'
  );
}

export async function signInWithApple(): Promise<SocialOutcome> {
  try {
    const apple = await askApple();
    if (!apple) return FAILED;
    const result = await signInWithAppleToken(apple.token, apple.nonce);
    return result.ok ? { ok: true } : failure(result.error);
  } catch (thrown) {
    if (isAppleCancellation(thrown)) return CANCELLED;
    console.warn('apple sign-in failed', thrown);
    return FAILED;
  }
}
