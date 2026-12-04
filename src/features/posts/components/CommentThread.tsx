import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View, type LayoutChangeEvent } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, spacing } from '@/theme/tokens';

import type { CommentThread as Thread } from '../domain/comments';
import type { PostComment } from '../domain/types';
import { CommentRow } from './CommentRow';

type RowActions = {
  avatars: Record<string, string>;
  onToggleLike: (comment: PostComment) => void;
  onReply: (comment: PostComment) => void;
  onSelect: (comment: PostComment) => void;
  onOpenAuthor: (comment: PostComment) => void;
  onOpenLikers: (comment: PostComment) => void;
};

type Props = RowActions & {
  thread: Thread;
  highlightId: string | null;
  // Reports where the highlighted comment sits, so the list can scroll to it.
  onHighlightLayout: (event: LayoutChangeEvent) => void;
};

// A top-level comment with its replies underneath, indented and closed by default ("Mostra N risposte").
export function CommentThread({ thread, highlightId, onHighlightLayout, ...actions }: Props) {
  const { t } = useTranslation('feed');
  const { comment, replies } = thread;
  const holdsHighlight = highlightId !== null && replies.some((reply) => reply.id === highlightId);
  // A comment opened from a notification must be visible: its conversation starts open.
  const [open, setOpen] = useState(holdsHighlight);
  const highlighted = (id: string) => id === highlightId;
  return (
    <View
      onLayout={highlighted(comment.id) || holdsHighlight ? onHighlightLayout : undefined}
      style={styles.thread}
    >
      <CommentRow
        comment={comment}
        isReply={false}
        highlighted={highlighted(comment.id)}
        {...actions}
      />
      {replies.length > 0 ? (
        <View style={styles.replies}>
          <Pressable
            accessibilityRole="button"
            hitSlop={spacing.sm}
            onPress={() => setOpen((current) => !current)}
            style={styles.toggle}
          >
            <View style={styles.rule} />
            <Text variant="body13Medium" color="textSecondary">
              {open
                ? t('comments.hideReplies')
                : t('comments.showReplies', { count: replies.length })}
            </Text>
          </Pressable>
          {open
            ? replies.map((reply) => (
                <CommentRow
                  key={reply.id}
                  comment={reply}
                  isReply
                  highlighted={highlighted(reply.id)}
                  {...actions}
                />
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  thread: { gap: spacing.sm },
  replies: { marginLeft: spacing.xl + spacing.sm, gap: spacing.md },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 32 },
  rule: { width: 24, height: 1, backgroundColor: colors.border },
});
