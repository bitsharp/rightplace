// Same limit as create_post (INVALID_TAGS beyond it).
export const MAX_TAGS = 10;

// Tap on a person in "Tagga amici": in if not there yet (up to the limit), out if already tagged.
export function toggleTag(tagged: string[], userId: string): string[] {
  if (tagged.includes(userId)) return tagged.filter((id) => id !== userId);
  if (tagged.length >= MAX_TAGS) return tagged;
  return [...tagged, userId];
}
