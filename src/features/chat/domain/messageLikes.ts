import type { Phrase } from '@/features/usage/domain/format';

import type { ChatMessage } from './messages';

// Optimistic update for the heart on a message; the server answer replaces it.
export function applyMessageLike(message: ChatMessage, liked: boolean): ChatMessage {
  if ((message.likedByMe ?? false) === liked) return message;
  return {
    ...message,
    likedByMe: liked,
    likeCount: Math.max(0, (message.likeCount ?? 0) + (liked ? 1 : -1)),
  };
}

// "1 like" / "4 likes": the plural is chosen by i18n from `count`.
export function messageLikeLine(count: number | undefined): Phrase | null {
  return count !== undefined && count > 0 ? { key: 'likes', params: { count } } : null;
}
