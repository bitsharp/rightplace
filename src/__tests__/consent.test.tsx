import { fireEvent, screen, waitFor } from '@testing-library/react-native';

import { TERMS_VERSION } from '@/features/legal/termsVersion';
import { renderApp } from '@/test/appFlows';
import { fakeProfileRow, fakeSupabase, setFakeTable } from '@/test/fakeSupabase';

const CHECKBOX = 'legal:consent.checkbox';
const CTA = 'legal:consent.cta';

// Same consent for every sign-in method: whoever has not accepted the current terms stops here first.
function recordConsentOnAccept() {
  fakeSupabase.rpc.mockImplementation(async (name: string) => {
    if (name === 'accept_terms')
      setFakeTable('profiles', [fakeProfileRow({ birth_date: null, gender: null })]);
    return { data: null, error: null };
  });
}

describe('consenso a termini e privacy', () => {
  it('un utente senza consenso (es. Google o Apple) vede il passo di consenso prima del profilo', async () => {
    await renderApp('needsConsent');
    expect(await screen.findByRole('header', { name: 'legal:consent.title' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'profile:setup.title' })).toBeNull();
  });

  it('anche aprendo direttamente la mappa si resta al consenso', async () => {
    await renderApp('needsConsent', '/map');
    expect(await screen.findByRole('header', { name: 'legal:consent.title' })).toBeOnTheScreen();
    expect(screen.queryByTestId('map-box')).toBeNull();
  });

  it('il bottone resta disabilitato finché la casella non è spuntata', async () => {
    await renderApp('needsConsent');
    const cta = await screen.findByRole('button', { name: CTA });
    expect(cta).toBeDisabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: CHECKBOX }));
    expect(screen.getByRole('button', { name: CTA })).toBeEnabled();
    await fireEvent.press(screen.getByRole('checkbox', { name: CHECKBOX }));
    expect(screen.getByRole('button', { name: CTA })).toBeDisabled();
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('accept_terms', expect.anything());
  });

  it('accettando registra la versione in vigore e prosegue con l’onboarding', async () => {
    recordConsentOnAccept();
    await renderApp('needsConsent');
    await fireEvent.press(await screen.findByRole('checkbox', { name: CHECKBOX }));
    await fireEvent.press(screen.getByRole('button', { name: CTA }));
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('accept_terms', { p_version: TERMS_VERSION });
    expect(await screen.findByRole('header', { name: 'profile:setup.title' })).toBeOnTheScreen();
  });

  it('chi aveva accettato una versione precedente deve accettare di nuovo', async () => {
    await renderApp('ready', '/map', { terms_version: '2026-01-01' });
    expect(await screen.findByRole('header', { name: 'legal:consent.title' })).toBeOnTheScreen();
  });

  it('chi ha già accettato la versione in vigore non vede il passo', async () => {
    await renderApp('ready', '/map');
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'legal:consent.title' })).toBeNull();
  });

  it('mostra l’errore se la registrazione del consenso fallisce e resta al passo', async () => {
    fakeSupabase.rpc.mockResolvedValue({ data: null, error: { message: 'NOT_AUTHENTICATED' } });
    await renderApp('needsConsent');
    await fireEvent.press(await screen.findByRole('checkbox', { name: CHECKBOX }));
    await fireEvent.press(screen.getByRole('button', { name: CTA }));
    expect(await screen.findByText('errors:rpc.NOT_AUTHENTICATED')).toBeOnTheScreen();
    expect(screen.getByRole('header', { name: 'legal:consent.title' })).toBeOnTheScreen();
  });

  it('permette di uscire e rimanda ai testi legali', async () => {
    await renderApp('needsConsent');
    expect(await screen.findByText('legal:consent.readTerms')).toBeOnTheScreen();
    expect(screen.getByText('legal:consent.readPrivacy')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'legal:consent.signOut' }));
    expect(fakeSupabase.auth.signOut).toHaveBeenCalled();
  });

  it('dopo la registrazione email il consenso già dato si registra da solo, senza secondo passo', async () => {
    recordConsentOnAccept();
    await renderApp('needsConsent', '/', {}, { terms_version: TERMS_VERSION });
    expect(await screen.findByRole('header', { name: 'profile:setup.title' })).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'legal:consent.title' })).toBeNull();
    await waitFor(() =>
      expect(fakeSupabase.rpc).toHaveBeenCalledWith('accept_terms', { p_version: TERMS_VERSION }),
    );
  });

  it('prima del db push (colonne assenti) nessuno viene chiuso fuori', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const real = fakeSupabase.from.getMockImplementation();
    fakeSupabase.from.mockImplementation(((table: string) => {
      const builder = real?.(table);
      if (!builder) throw new Error('fake missing');
      return {
        ...builder,
        select: (columns?: string) =>
          columns?.includes('terms_accepted_at')
            ? {
                eq: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: { code: '42703', message: 'column does not exist' },
                  }),
                }),
              }
            : builder.select(columns),
      };
    }) as never);
    await renderApp('ready', '/map');
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
  });
});
