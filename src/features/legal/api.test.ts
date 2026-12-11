import { fakeSupabase } from '@/test/fakeSupabase';

import { acceptTerms } from './api';
import { TERMS_VERSION } from './termsVersion';

describe('acceptTerms', () => {
  it('registra il consenso con la versione in vigore', async () => {
    await acceptTerms();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('accept_terms', { p_version: TERMS_VERSION });
  });

  it('rilancia l’errore tipizzato se il server rifiuta', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'INVALID_TERMS_VERSION' },
    });
    await expect(acceptTerms()).rejects.toMatchObject({ code: 'INVALID_TERMS_VERSION' });
  });
});
