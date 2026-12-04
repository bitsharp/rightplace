import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ScrollView,
  StyleSheet,
  type LayoutChangeEvent,
  type ScrollViewInstance,
} from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import type { ProfileTarget } from '@/features/profile/useOpenProfile';
import { spacing } from '@/theme/tokens';

import type { PostComment } from '../domain/types';
import { useComments, useToggleCommentLike } from '../hooks';
import { CommentThread } from './CommentThread';

type Props = {
  postId: string;
  highlightId: string | null;
  onSelect: (comment: PostComment) => void;
  onReply: (comment: PostComment) => void;
  onOpenLikers: (comment: PostComment) => void;
  onOpenAuthor: (target: ProfileTarget) => void;
  // The server refused a like (comment gone, blocked): the heart is already back, the sheet tells why.
  onLikeError: (error: unknown) => void;
};

export function CommentList({
  postId,
  highlightId,
  onSelect,
  onReply,
  onOpenLikers,
  onOpenAuthor,
  onLikeError,
}: Props) {
  const { t } = useTranslation('feed');
  const { comments, threads, isLoading, isError, hasOlder, loadOlder } = useComments(postId);
  const toggleLike = useToggleCommentLike(postId);
  const scroller = useRef<ScrollViewInstance>(null);
  const missing = highlightId !== null && !comments.some((comment) => comment.id === highlightId);
  useEffect(() => {
    if (missing && hasOlder && !isLoading) loadOlder();
  }, [missing, hasOlder, isLoading, loadOlder]);
  // One request for every author and every shown liker; the server only signs the photos I may see.
  const avatars = useAvatarUrls(
    comments.flatMap((comment) => [comment.userId, comment.topLiker?.userId]),
  );
  if (isError) return <Text color="textSecondary">{t('comments.loadError')}</Text>;
  if (!isLoading && comments.length === 0) {
    return <Text color="textSecondary">{t('comments.empty')}</Text>;
  }
  const scrollToHighlight = (event: LayoutChangeEvent) =>
    scroller.current?.scrollTo({ y: event.nativeEvent.layout.y, animated: false });
  return (
    <ScrollView
      ref={scroller}
      testID="comments-list"
      keyboardShouldPersistTaps="handled"
      style={styles.list}
      contentContainerStyle={styles.listContent}
    >
      {hasOlder ? (
        <Button label={t('comments.older')} variant="ghost" size="md" onPress={loadOlder} />
      ) : null}
      {threads.map((thread) => (
        <CommentThread
          key={thread.comment.id}
          thread={thread}
          highlightId={highlightId}
          onHighlightLayout={scrollToHighlight}
          avatars={avatars}
          onToggleLike={(comment) =>
            toggleLike.mutate(
              { commentId: comment.id, liked: !comment.likedByMe },
              { onError: onLikeError },
            )
          }
          onReply={onReply}
          onSelect={onSelect}
          onOpenAuthor={(comment) =>
            onOpenAuthor({ handle: comment.handle, isMine: comment.isMine })
          }
          onOpenLikers={onOpenLikers}
        />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 320 },
  listContent: { gap: spacing.md },
});
