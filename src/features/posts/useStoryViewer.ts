import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { useSession } from '@/features/auth/useSession';
import { useStories } from '@/features/map/hooks';
import { useOpenProfile } from '@/features/profile/useOpenProfile';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';

import { myStoryMoment, storyKey } from './domain/stories';
import { usePostPhotoUrls, usePostTags, useStoryPosts, useToggleLike } from './hooks';
import type { FeedPost } from './domain/types';
import { useSeenStories } from './store/seenStories';

// The key must be the one the TopBar ring uses: the server's latest_post_at for other people
// (get_stories), myStoryMoment of my own posts for "La tua storia".
function useStoryKey(userId: string, myPosts: readonly { visibleFrom: string }[] | undefined) {
  const { userId: me } = useSession();
  const stories = useStories();
  if (userId === me) {
    const moment = myStoryMoment(myPosts);
    return moment ? storyKey(userId, moment) : null;
  }
  const entry = stories.data?.find((story) => story.userId === userId);
  return entry ? storyKey(userId, entry.latestPostAt) : null;
}

export function useStoryViewer(userId: string) {
  const router = useRouter();
  const openProfile = useOpenProfile();
  const posts = useStoryPosts(userId);
  const key = useStoryKey(userId, posts.data);
  const toggleLike = useToggleLike();
  const [commentsFor, setCommentsFor] = useState<string | null>(null);
  const markSeen = useSeenStories((state) => state.markSeen);
  const photoIds = (posts.data ?? []).filter((post) => post.hasPhoto).map((post) => post.id);
  const photoUrls = usePostPhotoUrls(photoIds);
  const tags = usePostTags((posts.data ?? []).map((post) => post.id));
  const avatarUrls = useAvatarUrls([posts.data?.[0]?.authorId]);
  const loaded = posts.isSuccess && posts.data.length > 0;

  // Opening the story is what marks it as seen (local only).
  useEffect(() => {
    if (loaded && key) markSeen(key);
  }, [loaded, key, markSeen]);

  return {
    posts: posts.data ?? [],
    isLoading: posts.isLoading,
    isError: posts.isError,
    photoUrls,
    tags,
    avatarUrls,
    // A tagged person opens their profile (what I may see there is up to the server).
    openTagged: (handle: string) => openProfile({ handle, isMine: false }),
    // Same like mutation as the feed: it patches the story list too.
    toggleLike: (post: FeedPost) => toggleLike.mutate({ postId: post.id, liked: !post.likedByMe }),
    commentsFor,
    openComments: setCommentsFor,
    // Every post of a story has the same author: the first one names them.
    openAuthor: () => {
      const first = posts.data?.[0];
      if (first) openProfile({ handle: first.authorHandle, isMine: first.isMine });
    },
    close: () => (router.canGoBack() ? router.back() : router.replace('/feed')),
  };
}
