import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { hasNativeModule } from '@/features/auth/nativeSupport';
import { renderApp } from '@/test/appFlows';
import {
  fakeProfileRow,
  fakeSupabase,
  fakeUserSession,
  setFakeSession,
  setFakeTable,
} from '@/test/fakeSupabase';

jest.mock('@/features/auth/nativeSupport', () => ({ hasNativeModule: jest.fn(() => true) }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn() }));
jest.mock('expo-apple-authentication', () => {
  const { Pressable } = jest.requireActual<typeof import('react-native')>('react-native');
  const { createElement } = jest.requireActual<typeof import('react')>('react');
  return {
    isAvailableAsync: jest.fn(async () => true),
    signInAsync: jest.fn(),
    AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 },
    AppleAuthenticationButtonType: { SIGN_IN: 0, CONTINUE: 1 },
    AppleAuthenticationButtonStyle: { WHITE: 0, WHITE_OUTLINE: 1, BLACK: 2 },
    AppleAuthenticationButton: (props: { onPress: () => void; testID?: string }) =>
      createElement(Pressable, { testID: props.testID, onPress: props.onPress }),
  };
});
jest.mock('expo-crypto', () => ({
  ...jest.requireActual('expo-crypto'),
  randomUUID: () => 'raw-nonce',
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  digestStringAsync: jest.fn(async (_: string, value: string) => `hash(${value})`),
}));

const openAuthSession = jest.mocked(WebBrowser.openAuthSessionAsync);
const appleSignIn = jest.mocked(AppleAuthentication.signInAsync);
const appleAvailable = jest.mocked(AppleAuthentication.isAvailableAsync);
const nativeModule = jest.mocked(hasNativeModule);
const googleLabel = 'auth:social.google';

// What Supabase does on a real first social login: a confirmed session and a profile row without age yet.
function newUserSignsIn() {
  setFakeTable('profiles', [fakeProfileRow({ birth_date: null, gender: null })]);
  setFakeSession(fakeUserSession());
  return { data: {}, error: null };
}

beforeEach(() => {
  jest.clearAllMocks();
  nativeModule.mockReturnValue(true);
  appleAvailable.mockResolvedValue(true);
  Platform.OS = 'ios';
});

describe('bottoni di accesso social', () => {
  it.each(['/sign-in', '/sign-up'])(
    'su iOS %s mostra Apple, Google e la nota legale',
    async (url) => {
      await renderApp('signedOut', url);
      expect(await screen.findByTestId('apple-sign-in')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: googleLabel })).toBeOnTheScreen();
      expect(screen.getByText('auth:social.or')).toBeOnTheScreen();
      expect(screen.getByText('auth:social.legal')).toBeOnTheScreen();
    },
  );

  it('su Android c’è solo Google', async () => {
    Platform.OS = 'android';
    await renderApp('signedOut', '/sign-in');
    expect(await screen.findByRole('button', { name: googleLabel })).toBeOnTheScreen();
    expect(screen.queryByTestId('apple-sign-in')).toBeNull();
    expect(appleAvailable).not.toHaveBeenCalled();
  });

  it('se Apple non è disponibile sul dispositivo il bottone Apple non c’è', async () => {
    appleAvailable.mockResolvedValue(false);
    await renderApp('signedOut', '/sign-in');
    expect(await screen.findByRole('button', { name: googleLabel })).toBeOnTheScreen();
    expect(screen.queryByTestId('apple-sign-in')).toBeNull();
  });

  it('su una build vecchia senza moduli nativi nessun bottone social, e il form email resta', async () => {
    nativeModule.mockReturnValue(false);
    await renderApp('signedOut', '/sign-in');
    expect(await screen.findByRole('button', { name: 'auth:signIn.cta' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: googleLabel })).toBeNull();
    expect(screen.queryByTestId('apple-sign-in')).toBeNull();
    expect(screen.queryByText('auth:social.or')).toBeNull();
    expect(screen.queryByText('auth:social.legal')).toBeNull();
    expect(appleAvailable).not.toHaveBeenCalled();
  });
});

describe('Google', () => {
  it('dopo il ritorno scambia il codice e il nuovo utente va all’onboarding', async () => {
    fakeSupabase.auth.exchangeCodeForSession.mockImplementationOnce(async () => newUserSignsIn());
    openAuthSession.mockResolvedValueOnce({
      type: 'success',
      url: 'rightplace://auth/callback?code=g-code',
    });
    await renderApp('signedOut', '/sign-in');
    await fireEvent.press(await screen.findByRole('button', { name: googleLabel }));
    await waitFor(() =>
      expect(fakeSupabase.auth.exchangeCodeForSession).toHaveBeenCalledWith('g-code'),
    );
    expect(await screen.findByRole('header', { name: 'profile:setup.title' })).toBeOnTheScreen();
    const rpcNames = fakeSupabase.rpc.mock.calls.map(([name]) => name);
    expect(rpcNames.filter((name) => name === 'log_login')).toHaveLength(1);
  });

  it('se chiudo la finestra non vedo nessun errore e il bottone torna attivo', async () => {
    openAuthSession.mockResolvedValueOnce({ type: 'cancel' } as never);
    await renderApp('signedOut', '/sign-in');
    await fireEvent.press(await screen.findByRole('button', { name: googleLabel }));
    await waitFor(() => expect(openAuthSession).toHaveBeenCalled());
    expect(screen.queryByText(/^errors:auth\./)).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: googleLabel })).toBeEnabled());
  });

  it('se qualcosa va storto mostra un errore comprensibile', async () => {
    openAuthSession.mockResolvedValueOnce({
      type: 'success',
      url: 'rightplace://auth/callback?error=server_error',
    });
    await renderApp('signedOut', '/sign-up');
    await fireEvent.press(await screen.findByRole('button', { name: googleLabel }));
    expect(await screen.findByText('errors:auth.SOCIAL_FAILED')).toBeOnTheScreen();
  });
});

describe('Apple', () => {
  it('passa il token a Supabase col nonce e il nuovo utente va all’onboarding', async () => {
    appleSignIn.mockResolvedValueOnce({ identityToken: 'apple-jwt' } as never);
    fakeSupabase.auth.signInWithIdToken.mockImplementationOnce(async () => newUserSignsIn());
    await renderApp('signedOut', '/sign-in');
    await fireEvent.press(await screen.findByTestId('apple-sign-in'));
    await waitFor(() =>
      expect(fakeSupabase.auth.signInWithIdToken).toHaveBeenCalledWith({
        provider: 'apple',
        token: 'apple-jwt',
        nonce: 'raw-nonce',
      }),
    );
    expect(appleSignIn).toHaveBeenCalledWith(expect.objectContaining({ nonce: 'hash(raw-nonce)' }));
    expect(await screen.findByRole('header', { name: 'profile:setup.title' })).toBeOnTheScreen();
    expect(fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'log_login')).toHaveLength(1);
  });

  it('se chiudo il foglio Apple non vedo nessun errore', async () => {
    appleSignIn.mockRejectedValueOnce(
      Object.assign(new Error('x'), { code: 'ERR_REQUEST_CANCELED' }),
    );
    await renderApp('signedOut', '/sign-in');
    await fireEvent.press(await screen.findByTestId('apple-sign-in'));
    await waitFor(() => expect(appleSignIn).toHaveBeenCalled());
    expect(screen.queryByText(/^errors:auth\./)).toBeNull();
  });
});

describe('privacy', () => {
  it('nessun dato del provider va nel profilo: né metadati alla richiesta né scritture sul profilo', async () => {
    appleSignIn.mockResolvedValueOnce({
      identityToken: 'apple-jwt',
      fullName: { givenName: 'Mario', familyName: 'Rossi' },
    } as never);
    fakeSupabase.auth.signInWithIdToken.mockImplementationOnce(async () => newUserSignsIn());
    await renderApp('signedOut', '/sign-in');
    await fireEvent.press(await screen.findByTestId('apple-sign-in'));
    await screen.findByRole('header', { name: 'profile:setup.title' });
    expect(JSON.stringify(fakeSupabase.auth.signInWithIdToken.mock.calls)).not.toMatch(/Mario/);
    const writes = fakeSupabase.rpc.mock.calls
      .map(([name]) => String(name))
      .filter((name) => /^(set|update|upsert|save)_/.test(name));
    expect(writes).toEqual([]);
  });
});

describe('ritorno dal link dopo lo scambio già fatto', () => {
  it('non mostra l’errore del link se la sessione esiste già', async () => {
    fakeSupabase.auth.exchangeCodeForSession.mockResolvedValueOnce({
      data: null,
      error: { name: 'AuthApiError', code: 'flow_state_not_found' },
    });
    setFakeTable('profiles', [fakeProfileRow()]);
    setFakeSession(fakeUserSession());
    await renderApp('ready', '/auth/callback?code=used');
    await waitFor(() => expect(fakeSupabase.auth.exchangeCodeForSession).toHaveBeenCalled());
    expect(screen.queryByText('auth:callback.failed')).toBeNull();
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
  });
});
