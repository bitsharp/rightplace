import type { InfiniteData, QueryClient } from '@tanstack/react-query';

import type { PostComment } from './domain/types';
import { commentsKey } from './keys';
import type { Snapshot } from './cache';

type CommentsData = InfiniteData<PostComment[], string | undefined>;

// The comments of one post live in the pages of a single infinite query: every optimistic change goes through here.
function mapComments(
  queryClient: QueryClient,
  postId: string,
  change: (comments: PostComment[]) => PostComment[],
): void {
  queryClient.setQueryData<CommentsData>(commentsKey(postId), (data) =>
    data ? { ...data, pages: data.pages.map(change) } : data,
  );
}

export function patchComment(
  queryClient: QueryClient,
  postId: string,
  commentId: string,
  change: (comment: PostComment) => PostComment,
): void {
  mapComments(queryClient, postId, (comments) =>
    comments.map((comment) => (comment.id === commentId ? change(comment) : comment)),
  );
}

export function snapshotComments(queryClient: QueryClient, postId: string): Snapshot {
  return queryClient.getQueriesData({ queryKey: commentsKey(postId) });
}

// A top-level comment takes its replies with it (cascade on the server): the post counter drops by all of them.
export function commentsRemovedWith(
  queryClient: QueryClient,
  postId: string,
  commentId: string,
): number {
  const data = queryClient.getQueryData<CommentsData>(commentsKey(postId));
  const found = data?.pages.flat().find((comment) => comment.id === commentId);
  return 1 + (found?.replyCount ?? 0);
}
