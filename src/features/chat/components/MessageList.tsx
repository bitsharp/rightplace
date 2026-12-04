import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { LikeSummary } from '@/components/app/LikeSummary';
import { MessageBubble } from '@/components/app/MessageBubble';
import { Button } from '@/components/ui/Button';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { useScrollToMessage } from '@/components/app/useScrollToMessage';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { formatHandle } from '@/features/profile/domain/handle';
import { spacing } from '@/theme/tokens';

import { messageLikeLine } from '../domain/messageLikes';
import type { ChatMessage } from '../domain/messages';

type Props = {
  messages: ChatMessage[];
  photoUrls: Record<string, string>;
  // Signed profile photos by user id; missing = the initial.
  avatarUrls: Record<string, string>;
  hasMore: boolean;
  onLoadOlder: () => void;
  onRetry: (messageId: string) => void;
  onLongPress: (message: ChatMessage) => void;
  onOpenPhoto: (messageId: string) => void;
  // The heart: a double tap on a photo, or the menu. The server decides who may like what.
  onToggleLike: (message: ChatMessage) => void;
  onOpenLikers: (message: ChatMessage) => void;
  // Swipe to the right on a delivered bubble. Absent = no swipe.
  onReply?: (message: ChatMessage) => void;
};

// Inverted: the newest message sits at the bottom and the "chat created" event is the last item (the top).
export function MessageList({
  messages,
  photoUrls,
  avatarUrls,
  hasMore,
  onLoadOlder,
  onRetry,
  onLongPress,
  onOpenPhoto,
  onToggleLike,
  onOpenLikers,
  onReply,
}: Props) {
  const { t } = useTranslation('chat');
  const listRef = useRef<FlatList>(null);
  const scroll = useScrollToMessage(
    listRef,
    messages.map((message) => message.id),
  );
  return (
    <FlatList
      ref={listRef}
      onScrollToIndexFailed={scroll.onScrollToIndexFailed}
      inverted
      data={messages}
      keyExtractor={(message) => message.id}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      onEndReached={hasMore ? onLoadOlder : undefined}
      renderItem={({ item }) => (
        <MessageItem
          message={item}
          photoUri={photoUrls[item.id]}
          avatarUrls={avatarUrls}
          onRetry={onRetry}
          onLongPress={onLongPress}
          onOpenPhoto={onOpenPhoto}
          onToggleLike={onToggleLike}
          onOpenLikers={onOpenLikers}
          onReply={onReply}
          onOpenQuote={scroll.scrollTo}
          highlighted={scroll.highlightedId === item.id}
        />
      )}
      ListFooterComponent={
        <>
          {hasMore ? (
            <Button label={t('loadOlder')} variant="ghost" size="md" onPress={onLoadOlder} />
          ) : null}
          <MonoLabel tone="muted">{t('created')}</MonoLabel>
        </>
      }
      ListFooterComponentStyle={styles.footer}
    />
  );
}

type ItemProps = {
  message: ChatMessage;
  photoUri: string | undefined;
  avatarUrls: Record<string, string>;
  onRetry: (messageId: string) => void;
  onLongPress: (message: ChatMessage) => void;
  onOpenPhoto: (messageId: string) => void;
  onToggleLike: (message: ChatMessage) => void;
  onOpenLikers: (message: ChatMessage) => void;
  onReply?: (message: ChatMessage) => void;
  onOpenQuote: (messageId: string) => void;
  highlighted: boolean;
};

// Delivered messages only: like, copy (mine included) and, on other people's, moderation.
const canOpenActions = (message: ChatMessage): boolean => !message.pending && !message.failed;

function MessageItem({
  message,
  photoUri,
  avatarUrls,
  onRetry,
  onLongPress,
  onOpenPhoto,
  onToggleLike,
  onOpenLikers,
  onReply,
  onOpenQuote,
  highlighted,
}: ItemProps) {
  const { t } = useTranslation('chat');
  const sending = message.pending === true;
  const line = messageLikeLine(message.likeCount);
  return (
    <MessageBubble
      author={message.isMine ? 'me' : 'other'}
      senderName={message.isMine ? undefined : formatHandle(message.handle)}
      senderAvatar={
        message.isMine
          ? undefined
          : {
              initial: message.handle.replace(/^@/, '').charAt(0),
              photo: avatarPhotoFor(avatarUrls, message.userId),
            }
      }
      status={message.failed ? 'failed' : sending ? 'sending' : undefined}
      onRetry={() => onRetry(message.id)}
      onLongPress={canOpenActions(message) ? () => onLongPress(message) : undefined}
      onOpenPhoto={
        message.kind === 'photo' && !sending && !message.failed
          ? () => onOpenPhoto(message.id)
          : undefined
      }
      // a double tap only ever likes: it never takes a like back by accident
      onDoubleTapPhoto={
        message.kind === 'photo' && canOpenActions(message)
          ? () => {
              if (!message.likedByMe) onToggleLike(message);
            }
          : undefined
      }
      quote={message.replyTo}
      onOpenQuote={onOpenQuote}
      highlighted={highlighted}
      onSwipeReply={onReply && canOpenActions(message) ? () => onReply(message) : undefined}
      footer={
        line && message.topLiker ? (
          <LikeSummary
            label={t(line.key, line.params)}
            accessibilityLabel={t('likesOpen')}
            topLiker={message.topLiker}
            photo={avatarPhotoFor(avatarUrls, message.topLiker.userId)}
            onPress={() => onOpenLikers(message)}
          />
        ) : null
      }
      content={
        message.kind === 'photo'
          ? { kind: 'photo', uri: photoUri }
          : { kind: 'text', text: message.text ?? '' }
      }
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md, paddingVertical: spacing.md },
  footer: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
});
