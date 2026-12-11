import { prepareForSignOut } from '@/features/notifications/signOutCleanup';
import { endActiveUsageSession } from '@/features/usage/activeTracker';
import { logLogin } from '@/features/usage/api';
import { TERMS_VERSION } from '@/features/legal/termsVersion';
import type { Language } from '@/i18n/domain/pickLanguage';
import { authCallbackUrl } from '@/lib/deepLinks';
import { supabase } from '@/lib/supabase';

import { toAuthErrorCode, type AuthErrorCode } from './domain/authErrors';

export type AuthOutcome = { ok: true } | { ok: false; error: AuthErrorCode };

type Credentials = { email: string; password: string; captchaToken: string | null };

async function outcome(call: () => PromiseLike<{ error: unknown }>): Promise<AuthOutcome> {
  try {
    const { error } = await call();
    return error ? { ok: false, error: toAuthErrorCode(error) } : { ok: true };
  } catch (thrown) {
    return { ok: false, error: toAuthErrorCode(thrown) };
  }
}

// A session was really created (password sign-in, email confirmation link): one login for the usage log.
// Fire and forget, logLogin never throws: recording must not slow down or break signing in.
async function withLoginLog(pending: Promise<AuthOutcome>): Promise<AuthOutcome> {
  const result = await pending;
  if (result.ok) void logLogin();
  return result;
}

const captcha = (token: string | null) => token ?? undefined;

export function signUp({
  email,
  password,
  captchaToken,
  locale,
}: Credentials & { locale: Language }) {
  return outcome(() =>
    supabase.auth.signUp({
      email,
      password,
      // locale reaches profiles.locale via the sign-up trigger, so the confirmation email is localised;
      // terms_version is the consent ticked here: the client records it with accept_terms once the session exists
      options: {
        captchaToken: captcha(captchaToken),
        data: { locale, terms_version: TERMS_VERSION },
        emailRedirectTo: authCallbackUrl(),
      },
    }),
  );
}

export function signIn({ email, password, captchaToken }: Credentials) {
  return withLoginLog(
    outcome(() =>
      supabase.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken: captcha(captchaToken) },
      }),
    ),
  );
}

export async function signOut() {
  await endActiveUsageSession();
  await prepareForSignOut();
  return outcome(() => supabase.auth.signOut());
}

export function resendConfirmation(email: string, captchaToken: string | null) {
  return outcome(() =>
    supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: authCallbackUrl(), captchaToken: captcha(captchaToken) },
    }),
  );
}

export function sendPasswordReset(email: string, captchaToken: string | null) {
  return outcome(() =>
    supabase.auth.resetPasswordForEmail(email, {
      redirectTo: authCallbackUrl('reset-password'),
      captchaToken: captcha(captchaToken),
    }),
  );
}

export function updatePassword(password: string) {
  return outcome(() => supabase.auth.updateUser({ password }));
}

export function exchangeAuthCode(code: string) {
  return withLoginLog(outcome(() => supabase.auth.exchangeCodeForSession(code)));
}

export type GoogleUrlOutcome = { ok: true; url: string } | { ok: false; error: AuthErrorCode };

// skipBrowserRedirect: the app opens the URL in the system auth session itself, then exchanges the PKCE code.
export async function googleAuthUrl(): Promise<GoogleUrlOutcome> {
  try {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: authCallbackUrl(), skipBrowserRedirect: true },
    });
    if (error || !data.url) return { ok: false, error: toAuthErrorCode(error) };
    return { ok: true, url: data.url };
  } catch (thrown) {
    return { ok: false, error: toAuthErrorCode(thrown) };
  }
}

// `nonce` is the raw value: Apple received its SHA-256, Supabase hashes it again to check the token.
export function signInWithAppleToken(token: string, nonce: string) {
  return withLoginLog(
    outcome(() => supabase.auth.signInWithIdToken({ provider: 'apple', token, nonce })),
  );
}

export async function hasSession(): Promise<boolean> {
  const { data } = await supabase.auth.getSession();
  return data.session !== null;
}
