import type { Phrase } from '@/features/usage/domain/format';

import type { PostComment } from './types';

// Optimistic update for the heart under a comment; the server answer replaces it.
export function applyCommentLike(comment: PostComment, liked: boolean): PostComment {
  if (comment.likedByMe === liked) return comment;
  return {
    ...comment,
    likedByMe: liked,
    likeCount: Math.max(0, comment.likeCount + (liked ? 1 : -1)),
  };
}

// "1 like" / "12 likes": the plural is chosen by i18n from `count`.
export function likeLine(count: number): Phrase | null {
  return count > 0 ? { key: 'comments.likes', params: { count } } : null;
}
