import type { PostComment } from './types';

export const COMMENTS_PAGE_SIZE = 30;

// The server's limit counts top-level comments (their replies come along), so a page is "full" by those alone and
// the next page starts before the oldest top-level comment received.
export function nextCommentsCursor(lastPage: PostComment[]): string | undefined {
  const tops = lastPage.filter((comment) => comment.parentId === null);
  if (tops.length < COMMENTS_PAGE_SIZE) return undefined;
  return tops[tops.length - 1]?.createdAt;
}
