import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { ReplyBar } from '@/components/app/ReplyBar';
import { Icon } from '@/components/ui/Icon';
import { QuickEmojiBar } from '@/components/ui/QuickEmojiBar';
import { colors, heights, radius, spacing } from '@/theme/tokens';
import { typography } from '@/theme/typography';

import type { ReplyTarget } from '../domain/replyQuote';
import { useComposer } from '../useComposer';
import { FollowChip } from './FollowChip';
import { MentionSuggestions } from './MentionSuggestions';

type Props = {
  followingHandles: string[];
  mentionableHandles: string[];
  myHandle: string;
  requestedHandles: string[];
  onSend: (text: string) => void;
  onPhoto: () => void;
  // A video from the gallery (Miro, Dec 2026); missing hides the button.
  onVideo?: () => void;
  onFollow: (handle: string) => void;
  // The message being answered (the screen owns it: sending clears it).
  replyingTo?: ReplyTarget | null;
  onCancelReply?: () => void;
};

export function ChatComposer({
  followingHandles,
  mentionableHandles,
  myHandle,
  requestedHandles,
  onSend,
  onPhoto,
  onVideo,
  onFollow,
  replyingTo,
  onCancelReply,
}: Props) {
  const composer = useComposer(followingHandles, mentionableHandles, myHandle);
  const trimmed = composer.text.trim();
  const send = () => {
    if (trimmed === '') return;
    onSend(trimmed);
    composer.clear();
  };
  return (
    <View style={styles.box}>
      {replyingTo && onCancelReply ? (
        <ReplyBar target={replyingTo} onCancel={onCancelReply} />
      ) : null}
      <MentionSuggestions handles={composer.suggestions} onPick={composer.pickMention} />
      {composer.unknown.map((handle) => (
        <FollowChip
          key={handle}
          handle={handle}
          requested={requestedHandles.includes(handle)}
          onFollow={onFollow}
        />
      ))}
      <QuickEmojiBar onPick={composer.insertEmoji} />
      <InputRow
        composer={composer}
        canSend={trimmed !== ''}
        onSend={send}
        onPhoto={onPhoto}
        onVideo={onVideo}
      />
    </View>
  );
}

type RowProps = {
  composer: ReturnType<typeof useComposer>;
  canSend: boolean;
  onSend: () => void;
  onPhoto: () => void;
  onVideo?: () => void;
};

function InputRow({ composer, canSend, onSend, onPhoto, onVideo }: RowProps) {
  const { t } = useTranslation('chat');
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('composer.photo')}
        onPress={onPhoto}
        style={styles.iconButton}
      >
        <Icon name="camera" color="textSecondary" />
      </Pressable>
      {onVideo ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('composer.video')}
          onPress={onVideo}
          style={styles.iconButton}
        >
          <Icon name="video" color="textSecondary" />
        </Pressable>
      ) : null}
      <TextInput
        accessibilityLabel={t('composer.placeholder')}
        placeholder={t('composer.placeholder')}
        placeholderTextColor={colors.textSecondary}
        selectionColor={colors.primary}
        value={composer.text}
        selection={composer.forcedSelection}
        onChangeText={composer.changeText}
        onSelectionChange={(event) => composer.changeSelection(event.nativeEvent.selection)}
        multiline
        style={styles.input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('composer.send')}
        accessibilityState={{ disabled: !canSend }}
        onPress={onSend}
        style={[styles.iconButton, styles.send, canSend ? null : styles.sendOff]}
      >
        <Icon name="send" color="onAccent" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm, paddingTop: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  input: {
    ...typography.body15,
    flex: 1,
    maxHeight: 120,
    minHeight: heights.minTapTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    color: colors.text,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconButton: {
    width: heights.minTapTarget,
    height: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.button,
  },
  send: { backgroundColor: colors.going },
  sendOff: { opacity: 0.4 },
});
