import { TERMS_VERSION } from '../termsVersion';
import { hasCurrentConsent } from './termsConsent';

describe('hasCurrentConsent', () => {
  it('è vero se l’utente ha accettato la versione in vigore', () => {
    expect(hasCurrentConsent({ acceptedAt: '2026-12-11T10:00:00Z', version: TERMS_VERSION })).toBe(
      true,
    );
  });

  it('è falso se non c’è nessun consenso registrato', () => {
    expect(hasCurrentConsent({ acceptedAt: null, version: null })).toBe(false);
  });

  it('è falso se la versione accettata è diversa da quella in vigore', () => {
    expect(hasCurrentConsent({ acceptedAt: '2026-01-01T10:00:00Z', version: '2026-01-01' })).toBe(
      false,
    );
  });

  it('è falso se manca la data anche con la versione giusta', () => {
    expect(hasCurrentConsent({ acceptedAt: null, version: TERMS_VERSION })).toBe(false);
  });

  it('non blocca nessuno se il consenso non è ancora tracciabile (colonne assenti prima del db push)', () => {
    expect(hasCurrentConsent(null)).toBe(true);
  });
});
