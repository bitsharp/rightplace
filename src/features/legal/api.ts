import { callRpc } from '@/lib/callRpc';

import { TERMS_VERSION } from './termsVersion';

// Records now() and the current version on my own profile (accountability), the only write path.
export function acceptTerms(): Promise<void> {
  return callRpc('accept_terms', { p_version: TERMS_VERSION });
}
