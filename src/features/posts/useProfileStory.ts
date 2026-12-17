import { useRouter } from 'expo-router';

import { useSession } from '@/features/auth/useSession';
import { useStories } from '@/features/map/hooks';
import type { ProfileStory } from '@/features/profile/components/EnlargeablePhoto';

import { profileStory } from './domain/profileStory';
import { myStoryMoment } from './domain/stories';
import { useStoryPosts } from './hooks';
import { useSeenStories } from './store/seenStories';

// The ring on a profile photo (mine or a friend's): the same queries as the TopBar strip, so no extra request.
// get_stories only returns accepted follows, so a stranger's profile never shows one (principle 6).
export function useProfileStory(userId: string | undefined): ProfileStory | null {
  const router = useRouter();
  const { userId: me } = useSession();
  const stories = useStories();
  const mine = useStoryPosts(me ?? '');
  const seenKeys = useSeenStories((state) => state.seen);
  if (!userId) return null;
  const ring = profileStory({
    userId,
    me,
    entries: stories.data ?? [],
    myMoment: myStoryMoment(mine.data),
    seenKeys,
  });
  if (!ring) return null;
  return {
    seen: ring.seen,
    onOpen: () => router.push({ pathname: '/story/[userId]', params: { userId } }),
  };
}
