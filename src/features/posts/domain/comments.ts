import { formatHandle } from '@/features/profile/domain/handle';

import type { PostComment } from './types';

export type CommentThread = { comment: PostComment; replies: PostComment[] };
export type ReplyTarget = { parentId: string; handle: string };

// `flat` is oldest first. One level only: a reply whose top-level comment is not in the list (blocked author,
// page not loaded) is left out rather than shown without its context.
export function groupThreads(flat: PostComment[]): CommentThread[] {
  const threads = new Map<string, CommentThread>();
  for (const comment of flat) {
    if (comment.parentId === null) threads.set(comment.id, { comment, replies: [] });
  }
  for (const comment of flat) {
    if (comment.parentId !== null) threads.get(comment.parentId)?.replies.push(comment);
  }
  return [...threads.values()];
}

// Replying to a reply hangs from the top-level comment (like Instagram), but quotes who wrote the reply.
export function replyTargetOf(comment: PostComment): ReplyTarget {
  return { parentId: comment.parentId ?? comment.id, handle: comment.handle };
}

export const replyPrefill = (handle: string): string => `${formatHandle(handle)} `;
