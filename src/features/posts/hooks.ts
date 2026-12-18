import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { useManualRefresh } from '@/lib/useManualRefresh';

import {
  fetchCommentLikers,
  fetchComments,
  fetchFeedPage,
  fetchPost,
  fetchPostLikers,
  fetchPostPhotoUrls,
  fetchPostTags,
  fetchPostTarget,
  fetchStoryPosts,
  fetchUserPostsPage,
  FEED_PAGE_SIZE,
  USER_POSTS_PAGE_SIZE,
  type PostTag,
} from './api';
import { groupThreads } from './domain/comments';
import { nextCommentsCursor } from './domain/commentPages';
import { nextCursor } from './domain/feedPages';
import type { FeedCursor, PostComment } from './domain/types';
import {
  commentLikersKey,
  commentsKey,
  FEED_KEY,
  POST_TARGET_KEY,
  postKey,
  postLikersKey,
  postPhotoUrlsKey,
  postTagsKey,
  storyPostsKey,
  userPostsKey,
} from './keys';

export * from './keys';
export * from './commentMutations';
export * from './mutations';

// Signed URLs live 1 hour: renew a little before.
export const POST_URL_STALE_MS = 50 * 60 * 1000;
const MAX_PHOTOS_PER_REQUEST = 100;

// Principle 5: nothing of other people's posts, comments or photo URLs is ever written to disk.
const PRIVATE = { persist: false } as const;

export function usePostTarget() {
  return useQuery({ queryKey: POST_TARGET_KEY, queryFn: fetchPostTarget, meta: PRIVATE });
}

export function useFeed() {
  const query = useInfiniteQuery({
    queryKey: FEED_KEY,
    initialPageParam: undefined as FeedCursor | undefined,
    queryFn: ({ pageParam }) => fetchFeedPage(pageParam),
    getNextPageParam: (lastPage) => nextCursor(lastPage, FEED_PAGE_SIZE),
    refetchOnWindowFocus: true,
    meta: PRIVATE,
  });
  const manual = useManualRefresh(query.refetch);
  return {
    posts: query.data?.pages.flat() ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    isRefreshing: manual.isRefreshing,
    hasMore: query.hasNextPage,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
    refresh: manual.refresh,
  };
}

// The grid of a profile: mine, or an accepted follow's. `enabled` is false for a private profile, so a stranger's
// screen never even asks (the server would answer with nothing anyway).
export function useUserPosts(userId: string, enabled = true) {
  const query = useInfiniteQuery({
    queryKey: userPostsKey(userId),
    initialPageParam: undefined as FeedCursor | undefined,
    queryFn: ({ pageParam }) => fetchUserPostsPage(userId, pageParam),
    getNextPageParam: (lastPage) => nextCursor(lastPage, USER_POSTS_PAGE_SIZE),
    enabled: enabled && userId !== '',
    meta: PRIVATE,
  });
  const manual = useManualRefresh(query.refetch);
  return {
    posts: query.data?.pages.flat() ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    isRefreshing: manual.isRefreshing,
    hasMore: query.hasNextPage,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
    refresh: manual.refresh,
  };
}

// One post on its own page: null when the server shows it to me no more (expired, unfollowed, blocked, deleted).
export function usePost(postId: string) {
  return useQuery({
    queryKey: postKey(postId),
    queryFn: () => fetchPost(postId),
    enabled: postId !== '',
    meta: PRIVATE,
  });
}

// Who liked a post: whoever may see it (the server answers NOT_FOUND to anyone else).
export function usePostLikers(postId: string, enabled: boolean) {
  return useQuery({
    queryKey: postLikersKey(postId),
    queryFn: () => fetchPostLikers(postId),
    enabled: enabled && postId !== '',
    meta: PRIVATE,
  });
}

export function useStoryPosts(userId: string, enabled = true) {
  return useQuery({
    queryKey: storyPostsKey(userId),
    queryFn: () => fetchStoryPosts(userId),
    enabled: enabled && userId !== '',
    meta: PRIVATE,
  });
}

// The server returns newest first; the sheet reads oldest first, each top-level comment followed by its replies.
export function useComments(postId: string) {
  const query = useInfiniteQuery({
    queryKey: commentsKey(postId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => fetchComments(postId, pageParam),
    getNextPageParam: (lastPage: PostComment[]) => nextCommentsCursor(lastPage),
    meta: PRIVATE,
  });
  const comments = (query.data?.pages.flat() ?? []).slice().reverse();
  return {
    comments,
    threads: groupThreads(comments),
    isLoading: query.isLoading,
    isError: query.isError,
    hasOlder: query.hasNextPage,
    loadOlder: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
  };
}

// Who liked a comment: whoever can see the comment may ask (the server leaves out blocked people).
export function useCommentLikers(commentId: string | null) {
  return useQuery({
    queryKey: commentLikersKey(commentId ?? ''),
    queryFn: () => fetchCommentLikers(commentId ?? ''),
    enabled: commentId !== null,
    meta: PRIVATE,
  });
}

export function usePostPhotoUrls(postIds: string[]): Record<string, string> {
  const ids = postIds.slice(0, MAX_PHOTOS_PER_REQUEST);
  const query = useQuery({
    queryKey: postPhotoUrlsKey(ids),
    queryFn: () => fetchPostPhotoUrls(ids),
    enabled: ids.length > 0,
    staleTime: POST_URL_STALE_MS,
    refetchInterval: POST_URL_STALE_MS,
    placeholderData: keepPreviousData,
    meta: PRIVATE,
  });
  return query.data ?? {};
}

// Who is tagged in these posts, as far as I may know (get_post_tags applies principle 6).
export function usePostTags(postIds: string[]): Record<string, PostTag[]> {
  const ids = postIds.slice(0, MAX_PHOTOS_PER_REQUEST);
  const query = useQuery({
    queryKey: postTagsKey(ids),
    queryFn: () => fetchPostTags(ids),
    enabled: ids.length > 0,
    placeholderData: keepPreviousData,
    meta: PRIVATE,
  });
  return query.data ?? {};
}
