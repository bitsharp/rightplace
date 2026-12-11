import { renderHook, waitFor } from '@testing-library/react-native';

import { TERMS_VERSION } from '@/features/legal/termsVersion';
import { fakeProfileRow, fakeSupabase, setFakeTable } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { useAuthStore } from './store/authStore';
import { useSession } from './useSession';

const signedIn = (emailConfirmed = true) =>
  useAuthStore.setState({
    initialized: true,
    session: {
      userId: 'user-1',
      email: 'lince@example.com',
      emailConfirmed,
      signUpTermsVersion: null,
    },
  });

async function statusOf() {
  const { Wrapper } = createQueryWrapper();
  const { result } = await renderHook(() => useSession(), { wrapper: Wrapper });
  return result;
}

describe('useSession', () => {
  it('è loading prima di leggere la sessione', async () => {
    useAuthStore.setState({ initialized: false, session: null });
    expect((await statusOf()).current.status).toBe('loading');
  });

  it('è signedOut senza sessione', async () => {
    useAuthStore.setState({ initialized: true, session: null });
    expect((await statusOf()).current.status).toBe('signedOut');
  });

  it('è unverified con email da confermare', async () => {
    signedIn(false);
    expect((await statusOf()).current.status).toBe('unverified');
  });

  it('è needsProfile finché mancano età e genere', async () => {
    signedIn();
    setFakeTable('profiles', [fakeProfileRow({ birth_date: null, gender: null })]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsProfile'));
  });

  it('è needsConsent finché i termini in vigore non sono accettati, prima del profilo', async () => {
    signedIn();
    setFakeTable('profiles', [
      fakeProfileRow({ birth_date: null, terms_accepted_at: null, terms_version: null }),
    ]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsConsent'));
  });

  it('con una versione dei termini cambiata chiede di nuovo il consenso a chi era già dentro', async () => {
    signedIn();
    setFakeTable('profiles', [fakeProfileRow({ terms_version: '2026-01-01' })]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsConsent'));
  });

  it('dopo la registrazione email registra una volta il consenso già dato e non mostra il passo', async () => {
    useAuthStore.setState({
      initialized: true,
      session: {
        userId: 'user-1',
        email: 'lince@example.com',
        emailConfirmed: true,
        signUpTermsVersion: TERMS_VERSION,
      },
    });
    setFakeTable('profiles', [fakeProfileRow({ terms_accepted_at: null, terms_version: null })]);
    fakeSupabase.rpc.mockImplementation(async (name: string) => {
      if (name === 'accept_terms') setFakeTable('profiles', [fakeProfileRow()]);
      return { data: null, error: null };
    });
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('accept_terms', { p_version: TERMS_VERSION });
    expect(fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'accept_terms')).toHaveLength(1);
  });

  it('se la registrazione del consenso fallisce, la guardia lo chiede al passo di consenso', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    useAuthStore.setState({
      initialized: true,
      session: {
        userId: 'user-1',
        email: 'lince@example.com',
        emailConfirmed: true,
        signUpTermsVersion: TERMS_VERSION,
      },
    });
    setFakeTable('profiles', [fakeProfileRow({ terms_accepted_at: null, terms_version: null })]);
    fakeSupabase.rpc.mockResolvedValue({
      data: null,
      error: { message: 'Network request failed' },
    });
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsConsent'));
  });

  it('non registra il consenso della registrazione se la versione spuntata non è quella in vigore', async () => {
    useAuthStore.setState({
      initialized: true,
      session: {
        userId: 'user-1',
        email: 'lince@example.com',
        emailConfirmed: true,
        signUpTermsVersion: '2026-01-01',
      },
    });
    setFakeTable('profiles', [fakeProfileRow({ terms_accepted_at: null, terms_version: null })]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsConsent'));
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('accept_terms', expect.anything());
  });

  it('è needsHandle finché il @tag non è confermato', async () => {
    signedIn();
    setFakeTable('profiles', [fakeProfileRow({ handle_confirmed_at: null })]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('needsHandle'));
  });

  it('è ready con il profilo completo ed espone handle ed email', async () => {
    signedIn();
    setFakeTable('profiles', [fakeProfileRow()]);
    const result = await statusOf();
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.profile?.handle).toBe('lince.rosso');
    expect(result.current.email).toBe('lince@example.com');
  });

  it('segnala l’errore di caricamento del profilo invece di restare bloccato', async () => {
    signedIn();
    const { fakeSupabase } =
      jest.requireActual<typeof import('@/test/fakeSupabase')>('@/test/fakeSupabase');
    fakeSupabase.from.mockImplementationOnce(() => {
      throw new TypeError('Network request failed');
    });
    const result = await statusOf();
    await waitFor(() => expect(result.current.profileError).toBe(true));
    expect(result.current.status).toBe('loading');
  });
});
