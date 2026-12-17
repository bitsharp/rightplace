export const MAX_SEEN_KEYS = 200;

export const storyKey = (userId: string, latestPostAt: string): string =>
  `${userId}:${latestPostAt}`;

export const isUnseen = (
  story: { userId: string; latestPostAt: string },
  seenKeys: readonly string[],
): boolean => !seenKeys.includes(storyKey(story.userId, story.latestPostAt));

// Bounded on purpose: this set is the only thing stored on the phone, and only keys (no content).
export function markSeen(seenKeys: readonly string[], key: string): string[] {
  return [...seenKeys.filter((seen) => seen !== key), key].slice(-MAX_SEEN_KEYS);
}

// The key moment of "La tua storia". All my posts of one night share visible_from (the end of the night), so the count
// is part of it: a second post of the same night must light the ring again. They also leave the strip together.
export function myStoryMoment(
  posts: readonly { visibleFrom: string }[] | undefined,
): string | null {
  if (!posts || posts.length === 0) return null;
  const latest = posts.reduce(
    (max, post) => (post.visibleFrom > max ? post.visibleFrom : max),
    posts[0]?.visibleFrom ?? '',
  );
  return `${latest}#${posts.length}`;
}
