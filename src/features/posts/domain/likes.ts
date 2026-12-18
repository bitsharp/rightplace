import { formatHandle } from '@/features/profile/domain/handle';

import type { FeedPost } from './types';

// Optimistic update for the like toggle; the server answer replaces it.
export function applyLike(post: FeedPost, liked: boolean): FeedPost {
  if (post.likedByMe === liked) return post;
  return { ...post, likedByMe: liked, likeCount: Math.max(0, post.likeCount + (liked ? 1 : -1)) };
}

export type LikeLine = { key: string; params: { handle?: string; count?: number } };

// The line under a post, like Instagram: "Piace a @x e altri N". The server names one liker other than me (people
// I follow first); with nobody to name it falls back to "Piace a te" or the plain count.
export function postLikeLine(post: FeedPost): LikeLine | null {
  if (post.likeCount <= 0) return null;
  const top = post.topLiker;
  if (top) {
    const handle = formatHandle(top.handle);
    const others = post.likeCount - 1;
    if (others <= 0) return { key: 'likeLine.one', params: { handle } };
    return { key: 'likeLine.many', params: { handle, count: others } };
  }
  if (post.likedByMe && post.likeCount === 1) return { key: 'likeLine.you', params: {} };
  return { key: 'likeLine.count', params: { count: post.likeCount } };
}
