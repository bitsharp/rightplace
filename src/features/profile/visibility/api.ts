import { callRpc } from '@/lib/callRpc';

// The only write path to profiles.is_public (Miro, Dec 2026).
export async function setProfilePublic(isPublic: boolean): Promise<void> {
  await callRpc<unknown>('set_profile_public', { p_public: isPublic });
}
