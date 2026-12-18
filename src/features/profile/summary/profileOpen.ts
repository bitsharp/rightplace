import type { ProfileSummary } from './api';

// Mine, a person whose follow I had accepted by them, a public profile, or one with posts I may see (Miro, Dec 2026:
// public posts). The server decides: it sends the post count only then. Anyone else shows the identity and a lock.
export function isProfileOpen(
  summary: Pick<ProfileSummary, 'isMe' | 'followState' | 'postsCount'>,
): boolean {
  return summary.isMe || summary.followState === 'accepted' || summary.postsCount !== null;
}
