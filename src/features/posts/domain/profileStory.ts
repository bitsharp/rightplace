import { isUnseen, storyKey } from './stories';

type Input = {
  userId: string;
  me: string | null;
  // get_stories: accepted follows with a post in the last 24 h (the server already applied principle 6).
  entries: readonly { userId: string; latestPostAt: string }[];
  // myStoryMoment of my own posts, the key of "La tua storia".
  myMoment: string | null;
  seenKeys: readonly string[];
};

// The story ring around a profile photo: same keys as the TopBar strip, so seeing it in one place clears both.
export function profileStory({ userId, me, entries, myMoment, seenKeys }: Input): {
  seen: boolean;
} | null {
  if (userId === me) {
    return myMoment ? { seen: seenKeys.includes(storyKey(userId, myMoment)) } : null;
  }
  const entry = entries.find((candidate) => candidate.userId === userId);
  return entry ? { seen: !isUnseen(entry, seenKeys) } : null;
}
