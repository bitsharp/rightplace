import type { Story } from '@/components/app/TopBar';

import { isUnseen, storyKey } from './stories';

type Entry = { userId: string; handle: string; latestPostAt: string };

type Input = {
  me: { userId: string; handle: string };
  // myStoryMoment of my posts in the last 24 h (they count even before my followers can see them).
  myLatestPostAt: string | null;
  // Accepted follows with a post in the last 24 h, in the order the server gave.
  entries: readonly Entry[];
  seenKeys: readonly string[];
};

const initialOf = (handle: string) => handle.replace(/^@/, '').charAt(0).toUpperCase();

export function buildTopBarStories({ me, myLatestPostAt, entries, seenKeys }: Input): Story[] {
  const mine: Story[] = myLatestPostAt
    ? [
        {
          id: 'me',
          handle: me.handle,
          initial: initialOf(me.handle),
          tone: 'neutral',
          mine: true,
          seen: seenKeys.includes(storyKey(me.userId, myLatestPostAt)),
        },
      ]
    : [];
  const others = entries.map((entry): Story => {
    const seen = !isUnseen(entry, seenKeys);
    // Seen: no coloured border around the face either, only the plain ring (Miro, Dec 2026).
    return {
      id: entry.userId,
      handle: entry.handle,
      initial: initialOf(entry.handle),
      tone: seen ? 'neutral' : 'going',
      seen,
    };
  });
  // Instagram order: what is still to watch first (newest first, as the server sends it), then what I have seen.
  // With the newest-first order alone a story could end up past the fourth face, off screen (Miro, Dec 2026).
  return [
    ...mine,
    ...others.filter((story) => !story.seen),
    ...others.filter((story) => story.seen),
  ];
}
