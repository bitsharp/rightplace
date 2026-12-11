import { renderHook, waitFor } from '@testing-library/react-native';
import { act } from 'react';

import { fakeUserSession, setFakeSession } from '@/test/fakeSupabase';

import { toAuthSession, useAuthListener, useAuthStore } from './authStore';

describe('toAuthSession', () => {
  it('tiene solo id, email e conferma email', () => {
    expect(toAuthSession(fakeUserSession({ email_confirmed_at: null }))).toEqual({
      userId: 'user-1',
      email: 'lince@example.com',
      emailConfirmed: false,
      signUpTermsVersion: null,
    });
  });

  it('porta la versione dei termini spuntata alla registrazione email, se c’è', () => {
    const session = fakeUserSession({ user_metadata: { terms_version: '2026-12-11' } });
    expect(toAuthSession(session)?.signUpTermsVersion).toBe('2026-12-11');
  });

  it('ignora un valore non testuale nei metadati', () => {
    const session = fakeUserSession({ user_metadata: { terms_version: 42 } });
    expect(toAuthSession(session)?.signUpTermsVersion).toBeNull();
  });
});

describe('useAuthListener', () => {
  beforeEach(() => useAuthStore.setState({ initialized: false, session: null }));

  it('legge la sessione salvata all’avvio', async () => {
    setFakeSession(fakeUserSession());
    await renderHook(() => useAuthListener());
    await waitFor(() => expect(useAuthStore.getState().initialized).toBe(true));
    expect(useAuthStore.getState().session?.userId).toBe('user-1');
  });

  it('segue login e logout', async () => {
    await renderHook(() => useAuthListener());
    await waitFor(() => expect(useAuthStore.getState().initialized).toBe(true));
    expect(useAuthStore.getState().session).toBeNull();
    await act(async () => setFakeSession(fakeUserSession()));
    expect(useAuthStore.getState().session?.emailConfirmed).toBe(true);
    await act(async () => setFakeSession(null, 'SIGNED_OUT'));
    expect(useAuthStore.getState().session).toBeNull();
  });
});
