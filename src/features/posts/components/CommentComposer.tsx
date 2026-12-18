import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { QuickEmojiBar } from '@/components/ui/QuickEmojiBar';
import { Text } from '@/components/ui/Text';
import { MentionSuggestions } from '@/features/chat/components/MentionSuggestions';
import { insertMention } from '@/features/chat/domain/mentions';
import { useFollowers } from '@/features/friends/hooks';
import { rpcErrorCodeOf } from '@/lib/rpcError';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, heights, radius, spacing } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import { commentMentionSuggestions } from '../domain/commentMentions';
import { replyPrefill, type ReplyTarget } from '../domain/comments';
import {
  clampCommentLength,
  commentLength,
  insertAtSelection,
  MAX_COMMENT_LENGTH,
  type Selection,
} from '../domain/quickEmojis';
import { useAddComment } from '../hooks';

type Props = {
  postId: string;
  // Set by "Rispondi": the next comment is a reply to this top-level comment, starting with the @handle.
  replyTo?: ReplyTarget | null;
  onCancelReply?: () => void;
};

export function CommentComposer({ postId, replyTo = null, onCancelReply }: Props) {
  const { t } = useTranslation('feed');
  const { t: tErrors } = useTranslation('errors');
  const [text, setText] = useState('');
  const [cursor, setCursor] = useState<Selection | null>(null);
  // Controlled selection only right after an emoji, so the cursor lands behind it; any user move releases it.
  const [forced, setForced] = useState<Selection | undefined>(undefined);
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
  const add = useAddComment(postId, replyTo?.parentId);
  const followers = useFollowers();
  const caret = cursor?.start ?? text.length;
  const suggestions = commentMentionSuggestions(text, caret, followers.data ?? []);
  const trimmed = text.trim();
  const errorCode = rpcErrorCodeOf(add.error);
  // Replying starts the text with the @handle of the person answered, and the caret goes behind it. Adjusting state
  // while rendering (not in an effect) keeps the field from flashing the old text for a frame.
  const [seenReply, setSeenReply] = useState<ReplyTarget | null>(null);
  if (replyTo !== seenReply) {
    setSeenReply(replyTo);
    if (replyTo) {
      const prefill = replyPrefill(replyTo.handle);
      const caret = { start: prefill.length, end: prefill.length };
      setText(prefill);
      setCursor(caret);
      setForced(caret);
    }
  }
  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);
  // Just the mention is not a reply yet.
  const onlyMention = replyTo !== null && trimmed === replyPrefill(replyTo.handle).trim();
  const cancelReply = () => {
    setText('');
    onCancelReply?.();
  };
  const send = () =>
    add.mutate(trimmed, {
      onSuccess: () => {
        setText('');
        onCancelReply?.();
      },
    });
  const change = (next: string) => {
    setText(clampCommentLength(next));
    setCursor(null);
  };
  const moveCaret = (next: string, at: number) => {
    setText(next);
    setCursor({ start: at, end: at });
    setForced({ start: at, end: at });
  };
  const pickMention = (handle: string) => {
    const next = insertMention(text, caret, handle);
    if (commentLength(next.text) > MAX_COMMENT_LENGTH) return;
    moveCaret(next.text, next.cursor);
    inputRef.current?.focus();
  };
  const pickEmoji = (emoji: string) => {
    const next = insertAtSelection(text, cursor, emoji);
    if (commentLength(next.text) > MAX_COMMENT_LENGTH) return;
    moveCaret(next.text, next.cursor);
    inputRef.current?.focus();
  };
  return (
    <View style={styles.box}>
      {errorCode ? (
        <Text variant="body13" color="error">
          {tErrors(`rpc.${errorCode}`)}
        </Text>
      ) : null}
      {replyTo ? (
        <View style={styles.replyBar}>
          <Text variant="body13" color="textSecondary" style={styles.replyText}>
            {t('comments.replyingTo', { handle: formatHandle(replyTo.handle) })}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('comments.cancelReply')}
            hitSlop={spacing.md}
            onPress={cancelReply}
          >
            <Icon name="close" size={16} color="textSecondary" />
          </Pressable>
        </View>
      ) : null}
      <MentionSuggestions
        handles={suggestions}
        onPick={pickMention}
        hint={t('comments.mentionHint')}
      />
      <QuickEmojiBar onPick={pickEmoji} />
      <View style={styles.row}>
        <TextInput
          ref={inputRef}
          accessibilityLabel={t('comments.placeholder')}
          placeholder={t('comments.placeholder')}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.primary}
          multiline
          value={text}
          selection={forced}
          onChangeText={change}
          onSelectionChange={(event) => {
            setCursor(event.nativeEvent.selection);
            setForced(undefined);
          }}
          style={styles.input}
        />
        <Button
          label={t('comments.send')}
          size="md"
          loading={add.isPending}
          disabled={trimmed === '' || onlyMention}
          onPress={send}
        />
      </View>
      <Text variant="body12" color="textSecondary">
        {t('comments.counter', { count: commentLength(text), max: MAX_COMMENT_LENGTH })}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  replyBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  replyText: { flex: 1 },
  input: {
    ...typography.body15,
    flex: 1,
    maxHeight: 96,
    minHeight: heights.buttonMedium,
    color: colors.text,
    borderRadius: radius.segmented,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
