import { createHash } from 'crypto';

import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';

import { fakeSupabase, fakeUserSession } from '@/test/fakeSupabase';

import { signInWithApple, signInWithGoogle } from './social';

jest.mock('expo-linking', () => ({
  createURL: (path: string) => `rightplace://${path}`,
}));
jest.mock('@/features/usage/activeTracker', () => ({
  endActiveUsageSession: jest.fn(async () => undefined),
  setActiveTracker: jest.fn(),
}));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-apple-authentication', () => ({
  signInAsync: jest.fn(),
  AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
}));
jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => 'raw-nonce',
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(async (_: string, value: string) =>
    jest
      .requireActual<typeof import('crypto')>('crypto')
      .createHash('sha256')
      .update(value)
      .digest('hex'),
  ),
}));

const openAuthSession = jest.mocked(WebBrowser.openAuthSessionAsync);
const appleSignIn = jest.mocked(AppleAuthentication.signInAsync);
const loginCalls = () => fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'log_login');

describe('signInWithGoogle', () => {
  it('apre la sessione di sistema sull’URL OAuth e scambia il codice del ritorno', async () => {
    openAuthSession.mockResolvedValueOnce({
      type: 'success',
      url: 'rightplace://auth/callback?code=google-code',
    });
    await expect(signInWithGoogle()).resolves.toEqual({ ok: true });
    expect(openAuthSession).toHaveBeenCalledWith(
      'https://accounts.example/auth',
      'rightplace://auth/callback',
    );
    expect(fakeSupabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('google-code');
    expect(loginCalls()).toHaveLength(1);
  });

  it.each(['cancel', 'dismiss'] as const)(
    'se la persona chiude la finestra (%s) è un annullo',
    async (type) => {
      openAuthSession.mockResolvedValueOnce({ type } as never);
      await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'SOCIAL_CANCELLED' });
      expect(fakeSupabase.auth.exchangeCodeForSession).not.toHaveBeenCalled();
      expect(loginCalls()).toHaveLength(0);
    },
  );

  it('senza codice nel ritorno è un errore vero', async () => {
    openAuthSession.mockResolvedValueOnce({
      type: 'success',
      url: 'rightplace://auth/callback?error=access_denied',
    });
    await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
  });

  it('se Supabase non dà l’URL OAuth non apre nessuna finestra', async () => {
    fakeSupabase.auth.signInWithOAuth.mockResolvedValueOnce({ data: { url: null }, error: null });
    await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
    expect(openAuthSession).not.toHaveBeenCalled();
  });

  it('se il browser di sistema lancia è un errore vero, non un crash', async () => {
    openAuthSession.mockRejectedValueOnce(new Error('boom'));
    await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
  });

  it('se lo scambio fallisce ma una sessione esiste già (deep link arrivato prima) va bene', async () => {
    openAuthSession.mockResolvedValueOnce({
      type: 'success',
      url: 'rightplace://auth/callback?code=used',
    });
    fakeSupabase.auth.exchangeCodeForSession.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'flow_state_not_found' },
    });
    fakeSupabase.auth.getSession.mockResolvedValueOnce({
      data: { session: fakeUserSession() },
      error: null,
    });
    await expect(signInWithGoogle()).resolves.toEqual({ ok: true });
  });

  it('se lo scambio fallisce davvero restituisce SOCIAL_FAILED, e la rete resta rete', async () => {
    const failing = {
      type: 'success' as const,
      url: 'rightplace://auth/callback?code=bad',
    };
    openAuthSession.mockResolvedValueOnce(failing);
    fakeSupabase.auth.exchangeCodeForSession.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'flow_state_not_found' },
    });
    await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
    openAuthSession.mockResolvedValueOnce(failing);
    fakeSupabase.auth.exchangeCodeForSession.mockRejectedValueOnce(
      new TypeError('Network request failed'),
    );
    await expect(signInWithGoogle()).resolves.toEqual({ ok: false, error: 'NETWORK' });
  });
});

describe('signInWithApple', () => {
  it('manda ad Apple l’hash SHA-256 del nonce e a Supabase il nonce in chiaro', async () => {
    appleSignIn.mockResolvedValueOnce({ identityToken: 'apple-jwt' } as never);
    await expect(signInWithApple()).resolves.toEqual({ ok: true });
    const expectedHash = createHash('sha256').update('raw-nonce').digest('hex');
    expect(appleSignIn).toHaveBeenCalledWith({
      requestedScopes: [AppleAuthentication.AppleAuthenticationScope.EMAIL],
      nonce: expectedHash,
    });
    expect(fakeSupabase.auth.signInWithIdToken).toHaveBeenCalledWith({
      provider: 'apple',
      token: 'apple-jwt',
      nonce: 'raw-nonce',
    });
    expect(loginCalls()).toHaveLength(1);
  });

  it('non chiede mai nome e cognome ad Apple (identità = solo @handle)', async () => {
    appleSignIn.mockResolvedValueOnce({ identityToken: 'apple-jwt' } as never);
    await signInWithApple();
    const scopes = appleSignIn.mock.calls[0]?.[0]?.requestedScopes ?? [];
    expect(scopes).not.toContain(AppleAuthentication.AppleAuthenticationScope.FULL_NAME);
  });

  it('se la persona chiude il foglio Apple è un annullo', async () => {
    appleSignIn.mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    await expect(signInWithApple()).resolves.toEqual({ ok: false, error: 'SOCIAL_CANCELLED' });
    expect(fakeSupabase.auth.signInWithIdToken).not.toHaveBeenCalled();
  });

  it('senza token d’identità o con errore Apple è SOCIAL_FAILED', async () => {
    appleSignIn.mockResolvedValueOnce({ identityToken: null } as never);
    await expect(signInWithApple()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
    appleSignIn.mockRejectedValueOnce(new Error('ERR_REQUEST_FAILED'));
    await expect(signInWithApple()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
  });

  it('se Supabase rifiuta il token non registra login e dà SOCIAL_FAILED', async () => {
    appleSignIn.mockResolvedValueOnce({ identityToken: 'apple-jwt' } as never);
    fakeSupabase.auth.signInWithIdToken.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'bad_jwt' },
    });
    await expect(signInWithApple()).resolves.toEqual({ ok: false, error: 'SOCIAL_FAILED' });
    expect(loginCalls()).toHaveLength(0);
  });
});
