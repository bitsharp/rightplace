import { useRouter } from 'expo-router';

import { useSession } from '@/features/auth/useSession';
import { useDmUnreadCount } from '@/features/dm/hooks';
import { useUnreadChatCount, useUnseenActivityCount } from '@/features/notifications/hooks';
import { useStories } from '@/features/map/hooks';

import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { useOpenFeedback } from '@/features/feedback/useOpenFeedback';

import { canPost } from './domain/canPost';
import { myStoryMoment } from './domain/stories';
import { buildTopBarStories } from './domain/topBarStories';
import { usePostTarget, useStoryPosts } from './hooks';
import { useSeenStories } from './store/seenStories';

// One TopBar for every tab: feedback, handle, chats, news bell and stories (the "+" is in the tab bar).
// `extraAvatarIds` lets a screen add its own people (e.g. the friends map) to the same batch request.
export function useTopBar(extraAvatarIds: readonly string[] = []) {
  const router = useRouter();
  const { profile, userId } = useSession();
  const target = usePostTarget();
  const stories = useStories();
  const mine = useStoryPosts(userId ?? '');
  const seenKeys = useSeenStories((state) => state.seen);
  const unseenActivity = useUnseenActivityCount();
  const onOpenFeedback = useOpenFeedback();
  const chatUnread = useUnreadChatCount() + useDmUnreadCount();
  const handle = profile?.handle ?? '';
  const entries = stories.data ?? [];
  // One request for my photo and everyone in the strip: only the ones I may see come back.
  const avatars = useAvatarUrls([
    userId,
    ...entries.map((entry) => entry.userId),
    ...extraAvatarIds,
  ]);

  return {
    handle,
    myPhoto: avatarPhotoFor(avatars, userId),
    // The whole batch, for the screen that asked for extra ids.
    avatarUrls: avatars,
    canPost: canPost(target.data),
    // the heart: likes, comments and follow requests I have not opened yet. Not stories: they live in the Feed
    // only (Miro, Dec 2026), so an unseen story lit a dot that "Novità" could never clear.
    hasNews: unseenActivity > 0,
    chatUnread,
    stories: buildTopBarStories({
      me: { userId: userId ?? '', handle },
      // My posts of the last 24 h: the server only returns those (get_story_posts).
      myLatestPostAt: myStoryMoment(mine.data),
      entries,
      seenKeys,
    }).map((story) => {
      const photo = avatarPhotoFor(avatars, story.mine ? userId : story.id);
      return photo ? { ...story, photo } : story;
    }),
    onPost: () => router.push('/post/new'),
    onOpenChat: () => router.push('/chat'),
    onOpenProfile: () => router.push('/profile'),
    onOpenNews: () => router.push('/activity'),
    onOpenFeedback: () => void onOpenFeedback(),
    onOpenStory: (id: string) =>
      router.push({
        pathname: '/story/[userId]',
        params: { userId: id === 'me' ? (userId ?? '') : id },
      }),
  };
}
