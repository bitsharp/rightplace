import { callRpc } from '@/lib/callRpc';

import { normalizeBio } from '../domain/bio';

// The only write path to profiles.bio. The server trims, validates (150 characters, 4 lines) and answers INVALID_BIO.
export async function setMyBio(text: string): Promise<void> {
  await callRpc<unknown>('set_my_bio', { p_bio: normalizeBio(text) });
}
