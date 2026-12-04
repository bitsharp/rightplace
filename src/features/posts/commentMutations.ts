import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { confirmFeedback } from '@/lib/haptics';

import { addComment, deleteComment, setCommentLike } from './api';
import { patchPost } from './cache';
import { commentsRemovedWith, patchComment, snapshotComments } from './commentsCache';
import { applyCommentLike } from './domain/commentLikes';
import { commentsKey } from './keys';

function changeCommentCount(queryClient: QueryClient, postId: string, delta: number): void {
  patchPost(queryClient, postId, (post) => ({
    ...post,
    commentCount: Math.max(0, post.commentCount + delta),
  }));
  void queryClient.invalidateQueries({ queryKey: commentsKey(postId) });
}

// `parentId` makes it a reply (the server hangs it from the top-level comment); a reply counts as a comment too.
export function useAddComment(postId: string, parentId?: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (text: string) => addComment(postId, text, parentId),
    onSuccess: () => changeCommentCount(queryClient, postId, 1),
  });
}

export function useDeleteComment(postId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteComment,
    onSuccess: (_result, commentId) =>
      changeCommentCount(queryClient, postId, -commentsRemovedWith(queryClient, postId, commentId)),
  });
}

type LikeVariables = { commentId: string; liked: boolean };

// Optimistic heart: the server counter then replaces the guess (and the list is re-read for the liker avatar);
// a failure puts everything back as it was.
export function useToggleCommentLike(postId: string) {
  const queryClient = useQueryClient();
  return useMutation<
    { likeCount: number; likedByMe: boolean },
    Error,
    LikeVariables,
    { snapshot: ReturnType<typeof snapshotComments> }
  >({
    mutationFn: ({ commentId, liked }) => setCommentLike(commentId, liked),
    onMutate: async ({ commentId, liked }) => {
      await queryClient.cancelQueries({ queryKey: commentsKey(postId) });
      const snapshot = snapshotComments(queryClient, postId);
      patchComment(queryClient, postId, commentId, (comment) => applyCommentLike(comment, liked));
      if (liked) confirmFeedback();
      return { snapshot };
    },
    onSuccess: (result, { commentId }) => {
      patchComment(queryClient, postId, commentId, (comment) => ({ ...comment, ...result }));
      void queryClient.invalidateQueries({ queryKey: commentsKey(postId) });
    },
    onError: (_error, _variables, context) =>
      context?.snapshot.forEach(([key, data]) => queryClient.setQueryData(key, data)),
  });
}
