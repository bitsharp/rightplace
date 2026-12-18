import { RpcError } from '@/lib/rpcError';
import { fakeProfileRow, fakeSupabase, setFakeTable } from '@/test/fakeSupabase';

import {
  completeProfile,
  checkHandleAvailability,
  confirmHandle,
  deleteMyAccount,
  fetchMyProfile,
  regenerateHandle,
  setHandle,
  setLocale,
  setProfileCity,
} from './api';

describe('profile api', () => {
  it('legge e converte il proprio profilo', async () => {
    setFakeTable('profiles', [fakeProfileRow({ is_creator: true })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      id: 'user-1',
      handle: 'lince.rosso',
      birthDate: '2000-05-10',
      gender: 'female',
      locale: 'it',
      isCreator: true,
      handleChangedAt: null,
      handleConfirmedAt: '2026-11-01T10:00:00Z',
      handleWindow: { windowStartedAt: null, windowChanges: 0 },
      deleted: false,
    });
  });

  it('legge la settimana dei cambi del @tag', async () => {
    const start = '2026-12-16T10:00:00Z';
    setFakeTable('profiles', [
      fakeProfileRow({ handle_window_started_at: start, handle_window_changes: 3 }),
    ]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      handleWindow: { windowStartedAt: start, windowChanges: 3 },
    });
  });

  it('legge se il profilo è del supporto (false di default)', async () => {
    setFakeTable('profiles', [fakeProfileRow()]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ isSupport: false });
    setFakeTable('profiles', [fakeProfileRow({ is_support: true })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ isSupport: true });
  });

  it('legge se il profilo è dell’amministratore (false di default)', async () => {
    setFakeTable('profiles', [fakeProfileRow()]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ isAdmin: false });
    setFakeTable('profiles', [fakeProfileRow({ is_admin: true })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ isAdmin: true });
  });

  it('legge i permessi di dicembre: serata per tutta la città e profilo pubblico (false di default)', async () => {
    setFakeTable('profiles', [fakeProfileRow()]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      canCreateCitySpots: false,
      isPublic: false,
    });
    setFakeTable('profiles', [fakeProfileRow({ can_create_city_spots: true, is_public: true })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      canCreateCitySpots: true,
      isPublic: true,
    });
  });

  it('prima del db push (colonna is_admin assente) il profilo si carica lo stesso, admin = false', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    setFakeTable('profiles', [fakeProfileRow()]);
    const real = fakeSupabase.from.getMockImplementation();
    fakeSupabase.from.mockImplementation(((table: string) => {
      const builder = real?.(table);
      if (!builder) throw new Error('fake missing');
      return {
        ...builder,
        select: (columns?: string) => {
          return columns === 'is_admin'
            ? {
                eq: () => ({
                  maybeSingle: async () => ({
                    data: null,
                    error: { code: '42703', message: 'column profiles.is_admin does not exist' },
                  }),
                }),
              }
            : builder.select(columns);
        },
      };
    }) as never);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      handle: 'lince.rosso',
      isAdmin: false,
      canCreateCitySpots: false,
      isPublic: false,
    });
  });

  it('legge se i termini in vigore sono stati accettati', async () => {
    setFakeTable('profiles', [fakeProfileRow()]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ termsAccepted: true });
    setFakeTable('profiles', [fakeProfileRow({ terms_accepted_at: null, terms_version: null })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ termsAccepted: false });
    setFakeTable('profiles', [fakeProfileRow({ terms_version: '2026-01-01' })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ termsAccepted: false });
  });

  it('prima del db push (colonne del consenso assenti) il profilo si carica lo stesso e nessuno è bloccato', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    setFakeTable('profiles', [fakeProfileRow({ terms_accepted_at: null, terms_version: null })]);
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
                    error: {
                      code: '42703',
                      message: 'column profiles.terms_version does not exist',
                    },
                  }),
                }),
              }
            : builder.select(columns),
      };
    }) as never);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({
      handle: 'lince.rosso',
      termsAccepted: true,
    });
    expect(warn).toHaveBeenCalled();
  });

  it('espone lo slug della città del proprio profilo, null se non ne ha', async () => {
    setFakeTable('profiles', [fakeProfileRow({ cities: { slug: 'las-palmas' } })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ citySlug: 'las-palmas' });
    setFakeTable('profiles', [fakeProfileRow({ cities: null })]);
    await expect(fetchMyProfile('user-1')).resolves.toMatchObject({ citySlug: null });
  });

  it('salva la città della mappa con la RPC set_profile_city', async () => {
    await setProfileCity('las-palmas');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_profile_city', {
      p_city_slug: 'las-palmas',
    });
  });

  it('restituisce null se il profilo non esiste', async () => {
    await expect(fetchMyProfile('nessuno')).resolves.toBeNull();
  });

  it('rifiuta righe con forma inattesa', async () => {
    setFakeTable('profiles', [fakeProfileRow({ gender: 'robot' })]);
    await expect(fetchMyProfile('user-1')).rejects.toThrow();
  });

  it('completa il profilo con la RPC', async () => {
    await completeProfile({
      birthDate: '2000-05-10',
      gender: 'male',
      locale: 'en',
      locationOptIn: true,
      contactsOptIn: false,
      isCreator: false,
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('complete_profile', {
      p_birth_date: '2000-05-10',
      p_gender: 'male',
      p_city_slug: 'milano',
      p_locale: 'en',
      p_location_opt_in: true,
      p_contacts_opt_in: false,
      p_is_creator: false,
    });
  });

  it('trasforma UNDERAGE in un errore tipizzato', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'UNDERAGE', code: 'P0001' },
    });
    const error = await completeProfile({
      birthDate: '2010-01-01',
      gender: 'female',
      locale: 'it',
      locationOptIn: false,
      contactsOptIn: false,
      isCreator: false,
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(RpcError);
    expect((error as RpcError).code).toBe('UNDERAGE');
  });

  it('sceglie il proprio @tag con set_handle', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: 'luca_97', error: null });
    await expect(setHandle('luca_97')).resolves.toBe('luca_97');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_handle', { p_handle: 'luca_97' });
  });

  it('traduce gli errori di set_handle in codici tipizzati', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: null, error: { message: 'HANDLE_TAKEN' } });
    const error = await setHandle('luca_97').catch((caught: unknown) => caught);
    expect((error as RpcError).code).toBe('HANDLE_TAKEN');
  });

  it('controlla la disponibilità di un @tag', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: 'taken', error: null });
    await expect(checkHandleAvailability('luca_97')).resolves.toBe('taken');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('is_handle_available', { p_handle: 'luca_97' });
  });

  it('rifiuta uno stato di disponibilità sconosciuto', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: 'boh', error: null });
    await expect(checkHandleAvailability('luca_97')).rejects.toThrow();
  });

  it('conferma il @tag con la RPC', async () => {
    await confirmHandle();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('confirm_handle', undefined);
  });

  it('cambia handle, lingua e cancella l’account via RPC', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: 'volpe.oro', error: null });
    await expect(regenerateHandle()).resolves.toBe('volpe.oro');
    await setLocale('en');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_locale', { p_locale: 'en' });
    // Auth emails (reset password) read the language from user metadata
    expect(fakeSupabase.auth.updateUser).toHaveBeenCalledWith({ data: { locale: 'en' } });
    await deleteMyAccount();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('delete_my_account', undefined);
  });
});
