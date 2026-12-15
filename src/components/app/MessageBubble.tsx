import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { LinkedText } from '@/components/ui/LinkedText';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { useDoubleTap } from '@/lib/useDoubleTap';
import { colors, radius, spacing } from '@/theme/tokens';

import type { ReplyQuote } from '@/features/chat/domain/replyQuote';

import { HeartBurst } from './HeartBurst';
import { PhotoFrame } from './PhotoFrame';
import { ReplyQuoteView } from './ReplyQuote';
import { SwipeToReply } from './SwipeToReply';

type Content =
  | { kind: 'text'; text: string }
  | { kind: 'photo'; caption?: string; uri?: string; scene?: number };

type Props = {
  author: 'me' | 'other';
  content: Content;
  senderName?: string;
  // Small face next to the handle of other people's messages: the photo only when the server signed it for me.
  senderAvatar?: { initial: string; photo?: AvatarPhoto };
  // Only for my own messages while they are being sent (optimistic) or when sending failed.
  status?: 'sending' | 'failed';
  onRetry?: () => void;
  // Long press opens the moderation actions (report / block).
  onLongPress?: () => void;
  // Tap on a delivered photo opens it full screen.
  onOpenPhoto?: () => void;
  // Double tap on a delivered message: the like toggles (on a photo a heart pops over it). On a photo the
  // single tap then waits a moment before opening it.
  onDoubleTap?: () => void;
  // Under the bubble: the likers line.
  footer?: ReactNode;
  // The message this one answers, drawn above the bubble; a tap on it asks the list to scroll to the original.
  quote?: ReplyQuote | null;
  onOpenQuote?: (messageId: string) => void;
  // Swipe to the right on the bubble: start a reply (the menu has the same entry). Absent = no swipe.
  onSwipeReply?: () => void;
  // Briefly true on the message a quote has just scrolled to.
  highlighted?: boolean;
};

export function MessageBubble({
  author,
  content,
  senderName,
  senderAvatar,
  status,
  onRetry,
  onLongPress,
  onOpenPhoto,
  onDoubleTap,
  footer,
  quote,
  onOpenQuote,
  onSwipeReply,
  highlighted,
}: Props) {
  const { t } = useTranslation('ui');
  const mine = author === 'me';
  const failed = status === 'failed';
  const opensPhoto = !failed && content.kind === 'photo' && onOpenPhoto !== undefined;
  const [burst, setBurst] = useState(0);
  const doubleTapPress = useDoubleTap(
    () => {
      if (content.kind === 'photo') setBurst((count) => count + 1);
      onDoubleTap?.();
    },
    opensPhoto ? onOpenPhoto : undefined,
    opensPhoto && onDoubleTap !== undefined,
  );
  const onPress = failed
    ? onRetry
    : onDoubleTap
      ? doubleTapPress
      : opensPhoto
        ? onOpenPhoto
        : undefined;
  const bubble = (
    <View testID="bubble-wrap" style={[styles.wrap, mine ? styles.mine : styles.theirs]}>
      {!mine && senderName ? (
        <View style={styles.sender}>
          {senderAvatar ? (
            <Avatar
              intent="neutral"
              size={SENDER_AVATAR}
              initial={senderAvatar.initial}
              photo={senderAvatar.photo}
              enlarge="tap"
            />
          ) : null}
          <Text variant="body12" color="maybe">
            {senderName}
          </Text>
        </View>
      ) : null}
      {quote ? <ReplyQuoteView quote={quote} onOpen={onOpenQuote} /> : null}
      <Pressable
        accessibilityRole={failed || opensPhoto ? 'button' : undefined}
        accessibilityLabel={opensPhoto ? t('photoViewer.open') : undefined}
        onPress={onPress}
        onLongPress={onLongPress}
        style={mine ? styles.mine : undefined}
      >
        {content.kind === 'text' ? (
          <TextBubble mine={mine} text={content.text} highlighted={highlighted} />
        ) : (
          <PhotoBubble mine={mine} burst={burst} highlighted={highlighted} {...content} />
        )}
      </Pressable>
      {status ? (
        <Text variant="label10" color={status === 'failed' ? 'error' : 'textSecondary'}>
          {t(`chat.${status === 'failed' ? 'failed' : 'sending'}`)}
        </Text>
      ) : null}
      {footer}
    </View>
  );
  if (!onSwipeReply) return bubble;
  return <SwipeToReply onReply={onSwipeReply}>{bubble}</SwipeToReply>;
}

function TextBubble({
  mine,
  text,
  highlighted,
}: {
  mine: boolean;
  text: string;
  highlighted?: boolean;
}) {
  return (
    <View
      testID="bubble"
      style={[
        styles.bubble,
        mine ? styles.bubbleMine : styles.bubbleTheirs,
        highlighted ? styles.highlighted : null,
      ]}
    >
      <LinkedText
        text={text}
        variant={mine ? 'body15Strong' : 'body15'}
        color={mine ? 'onAccent' : 'text'}
        linkColor={mine ? 'onAccent' : 'maybe'}
      />
    </View>
  );
}

function PhotoBubble({
  mine,
  burst,
  caption,
  uri,
  scene,
  highlighted,
}: {
  mine: boolean;
  burst: number;
  highlighted?: boolean;
  caption?: string;
  uri?: string;
  scene?: number;
}) {
  const { t } = useTranslation('ui');
  return (
    <>
      <View
        style={[styles.frame, { borderColor: mine || highlighted ? colors.going : colors.border }]}
      >
        <PhotoFrame height={150} uri={uri} scene={scene} accessibilityLabel={caption} />
        <HeartBurst count={burst} />
        {caption ? <LinkedText text={caption} variant="body14" style={styles.caption} /> : null}
      </View>
      {mine ? <MonoLabel>{t('chat.followersOnly')}</MonoLabel> : null}
    </>
  );
}

const SENDER_AVATAR = 20;

const styles = StyleSheet.create({
  sender: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  wrap: { maxWidth: '82%', gap: spacing.xs },
  mine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  theirs: { alignSelf: 'flex-start' },
  bubble: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + 2,
    borderRadius: radius.card,
  },
  bubbleMine: { backgroundColor: colors.going, borderBottomRightRadius: 4 },
  bubbleTheirs: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  frame: {
    width: 230,
    borderRadius: radius.card,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: colors.surface,
  },
  highlighted: { backgroundColor: colors.goingFill },
  caption: { paddingVertical: spacing.sm + 2, paddingHorizontal: spacing.md },
});
