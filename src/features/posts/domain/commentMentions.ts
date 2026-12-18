import { activeMentionQuery, suggestMentions } from '@/features/chat/domain/mentions';

// Who can be tagged in a comment (Luca, Dec 2026): only the people who follow me (accepted follow, from
// get_followers: the server already leaves out pending requests and blocked people, principle 6).
export function commentMentionSuggestions(
  text: string,
  cursor: number,
  followers: { handle: string }[],
): string[] {
  const query = activeMentionQuery(text, cursor);
  if (query === null) return [];
  const handles = followers.map((follower) => follower.handle.replace(/^@/, ''));
  return suggestMentions(query, handles);
}
