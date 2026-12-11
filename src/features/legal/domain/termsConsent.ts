import { TERMS_VERSION } from '../termsVersion';

// null = consent not trackable yet (columns missing before `db push`): nobody is locked out of the app.
export type TermsConsent = { acceptedAt: string | null; version: string | null } | null;

export function hasCurrentConsent(terms: TermsConsent): boolean {
  if (terms === null) return true;
  return terms.acceptedAt !== null && terms.version === TERMS_VERSION;
}
