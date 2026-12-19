import { endActiveUsageSession } from '@/features/usage/activeTracker';
import { useNotificationStore } from '@/features/notifications/store/notificationStore';
import { TERMS_VERSION } from '@/features/legal/termsVersion';
import { clearStoredSession } from '@/lib/supabase';
import { fakeSupabase, fakeUserSession } from '@/test/fakeSupabase';

import {
  exchangeAuthCode,
  googleAuthUrl,
  hasSession,
  signInWithAppleToken,
  resendConfirmation,
  sendPasswordReset,
  signIn,
  SIGN_OUT_STEP_TIMEOUT_MS,
  signOut,
  signUp,
  updatePassword,
} from './api';

jest.mock('@/features/usage/activeTracker', () => ({
  endActiveUsageSession: jest.fn(async () => undefined),
  setActiveTracker: jest.fn(),
}));

jest.mock('expo-linking', () => ({
  createURL: (path: string, options?: { queryParams?: Record<string, string> }) =>
    `rightplace://${path}${options?.queryParams ? `?next=${options.queryParams.next}` : ''}`,
}));

const credentials = {
  email: 'lince@example.com',
  password: 'Serata-2026',
  captchaToken: 'cf-token',
};

describe('auth api', () => {
  it('registra con token captcha, lingua e link di conferma verso l’app', async () => {
    await expect(signUp({ ...credentials, locale: 'en' })).resolves.toEqual({ ok: true });
    expect(fakeSupabase.auth.signUp).toHaveBeenCalledWith({
      email: 'lince@example.com',
      password: 'Serata-2026',
      options: {
        captchaToken: 'cf-token',
        data: { locale: 'en', terms_version: TERMS_VERSION },
        emailRedirectTo: 'rightplace://auth/callback',
      },
    });
  });

  it('traduce gli errori di Supabase in codici', async () => {
    fakeSupabase.auth.signUp.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'user_already_exists' },
    });
    await expect(signUp({ ...credentials, locale: 'it' })).resolves.toEqual({
      ok: false,
      error: 'EMAIL_TAKEN',
    });
  });

  it('riconosce gli errori di rete anche quando la chiamata lancia', async () => {
    fakeSupabase.auth.signInWithPassword.mockRejectedValueOnce(
      new TypeError('Network request failed'),
    );
    await expect(signIn(credentials)).resolves.toEqual({ ok: false, error: 'NETWORK' });
  });

  it('accede passando il token captcha', async () => {
    await signIn(credentials);
    expect(fakeSupabase.auth.signInWithPassword).toHaveBeenCalledWith({
      email: 'lince@example.com',
      password: 'Serata-2026',
      options: { captchaToken: 'cf-token' },
    });
  });

  it('omette il captcha quando Turnstile non è configurato', async () => {
    await signIn({ ...credentials, captchaToken: null });
    expect(fakeSupabase.auth.signInWithPassword).toHaveBeenCalledWith(
      expect.objectContaining({ options: { captchaToken: undefined } }),
    );
  });

  it('reinvia la conferma e manda il reset password con il deep link giusto', async () => {
    await resendConfirmation('lince@example.com', null);
    expect(fakeSupabase.auth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'lince@example.com',
      options: { emailRedirectTo: 'rightplace://auth/callback', captchaToken: undefined },
    });
    await sendPasswordReset('lince@example.com', 'cf');
    expect(fakeSupabase.auth.resetPasswordForEmail).toHaveBeenCalledWith('lince@example.com', {
      redirectTo: 'rightplace://auth/callback?next=reset-password',
      captchaToken: 'cf',
    });
  });

  it('cambia la password e scambia il codice del link email', async () => {
    await expect(updatePassword('Nuova-password-1')).resolves.toEqual({ ok: true });
    expect(fakeSupabase.auth.updateUser).toHaveBeenCalledWith({ password: 'Nuova-password-1' });
    await expect(exchangeAuthCode('abc')).resolves.toEqual({ ok: true });
    expect(fakeSupabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('abc');
  });
});

describe('accesso social', () => {
  const loginCalls = () => fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'log_login');

  it('chiede a Supabase l’URL OAuth di Google con PKCE, senza aprire il browser da solo', async () => {
    await expect(googleAuthUrl()).resolves.toEqual({
      ok: true,
      url: 'https://accounts.example/auth',
    });
    expect(fakeSupabase.auth.signInWithOAuth).toHaveBeenCalledWith({
      provider: 'google',
      options: { redirectTo: 'rightplace://auth/callback', skipBrowserRedirect: true },
    });
  });

  it('traduce l’errore di Supabase quando l’URL OAuth non arriva', async () => {
    fakeSupabase.auth.signInWithOAuth.mockResolvedValueOnce({
      data: { url: null },
      error: new TypeError('Network request failed'),
    });
    await expect(googleAuthUrl()).resolves.toEqual({ ok: false, error: 'NETWORK' });
    fakeSupabase.auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: null }, error: null });
    await expect(googleAuthUrl()).resolves.toEqual({ ok: false, error: 'UNKNOWN' });
  });

  it('accede con il token Apple e il nonce in chiaro, registrando un login', async () => {
    await expect(signInWithAppleToken('id-token', 'raw-nonce')).resolves.toEqual({ ok: true });
    expect(fakeSupabase.auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'apple',
      token: 'id-token',
      nonce: 'raw-nonce',
    });
    expect(loginCalls()).toHaveLength(1);
  });

  it('con il token Apple rifiutato non registra login', async () => {
    fakeSupabase.auth.signInWithIdToken.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'bad_jwt' },
    });
    await expect(signInWithAppleToken('x', 'n')).resolves.toEqual({ ok: false, error: 'UNKNOWN' });
    expect(loginCalls()).toHaveLength(0);
  });

  it('sa dire se una sessione esiste già (codice consumato da un altro ingresso)', async () => {
    await expect(hasSession()).resolves.toBe(false);
    fakeSupabase.auth.getSession.mockResolvedValueOnce({
      data: { session: fakeUserSession() },
      error: null,
    });
    await expect(hasSession()).resolves.toBe(true);
  });
});

describe('signOut', () => {
  it('prima di uscire toglie il token push del dispositivo, poi chiude la sessione', async () => {
    useNotificationStore.getState().setPushToken('ExponentPushToken[abc]');
    await expect(signOut()).resolves.toEqual({ ok: true });
    const unregisterOrder = fakeSupabase.rpc.mock.invocationCallOrder[0];
    const signOutOrder = fakeSupabase.auth.signOut.mock.invocationCallOrder[0];
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('unregister_push_token', {
      p_token: 'ExponentPushToken[abc]',
    });
    expect(unregisterOrder).toBeLessThan(signOutOrder ?? 0);
  });

  it('esce solo da questo dispositivo, non dagli altri telefoni dello stesso account', async () => {
    await signOut();
    expect(fakeSupabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('esce anche se la chiusura della sessione di utilizzo non risponde mai', async () => {
    jest.useFakeTimers();
    jest.mocked(endActiveUsageSession).mockImplementationOnce(() => new Promise(() => undefined));
    const pending = signOut();
    await jest.advanceTimersByTimeAsync(SIGN_OUT_STEP_TIMEOUT_MS);
    await expect(pending).resolves.toEqual({ ok: true });
    expect(fakeSupabase.auth.signOut).toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('se Supabase non chiude la sessione, la cancella dal telefono e riprova', async () => {
    jest.mocked(clearStoredSession).mockClear();
    fakeSupabase.auth.signOut.mockResolvedValueOnce({
      error: { name: 'AuthRetryableFetchError', status: 0 },
    });
    await expect(signOut()).resolves.toEqual({ ok: true });
    expect(clearStoredSession).toHaveBeenCalledTimes(1);
    expect(fakeSupabase.auth.signOut).toHaveBeenCalledTimes(2);
  });
});

describe('registro degli accessi', () => {
  const loginCalls = () => fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'log_login');

  it('un accesso riuscito registra un solo login con piattaforma e versione', async () => {
    await signIn(credentials);
    expect(loginCalls()).toEqual([['log_login', { p_platform: 'ios', p_app_version: null }]]);
  });

  it('un accesso fallito non registra nulla', async () => {
    fakeSupabase.auth.signInWithPassword.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'invalid_credentials' },
    });
    await signIn(credentials);
    expect(loginCalls()).toHaveLength(0);
  });

  it('lo scambio del codice di conferma email (crea la sessione) registra un login', async () => {
    await exchangeAuthCode('code-1');
    expect(loginCalls()).toHaveLength(1);
  });

  it('se il registro fallisce l’accesso riesce comunque', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fakeSupabase.rpc.mockResolvedValueOnce({ data: null, error: { message: 'down' } });
    await expect(signIn(credentials)).resolves.toEqual({ ok: true });
  });

  it('il logout chiude prima la sessione di utilizzo', async () => {
    const order: string[] = [];
    fakeSupabase.auth.signOut.mockImplementationOnce(async () => {
      order.push('signOut');
      return { error: null };
    });
    jest.mocked(endActiveUsageSession).mockImplementationOnce(async () => {
      order.push('endUsage');
    });
    await signOut();
    expect(order).toEqual(['endUsage', 'signOut']);
  });
});
