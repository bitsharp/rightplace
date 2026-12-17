import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { Toast } from '@/components/ui/Toast';
import { colors, heights, spacing } from '@/theme/tokens';

import { PhotoSourceSheet } from '@/components/app/PhotoSourceSheet';
import { PhotoViewer } from '@/components/app/PhotoViewer';
import { ChatComposer } from '../components/ChatComposer';
import { ComposerDock } from '../components/ComposerDock';
import { ExpiryBanner } from '../components/ExpiryBanner';
import { ChatLikersSheet } from '../components/ChatLikersSheet';
import { MessageActionsSheet, type MessageNotice } from '../components/MessageActionsSheet';
import { MessageList } from '../components/MessageList';
import { PhotoStrip } from '../components/PhotoStrip';
import type { ChatMessage } from '../domain/messages';
import { useNightChatScreen } from '../useNightChatScreen';
import { useNotice } from '../useNotice';

export function NightChatScreen({ roomId }: { roomId: string }) {
  const { t } = useTranslation('chat');
  const screen = useNightChatScreen(roomId);
  const [notice, setNotice] = useNotice();
  const toggleLike = (message: ChatMessage) =>
    screen.toggleLike(message, () => setNotice('likeFailed'));
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <ChatHeader title={screen.title} onBack={screen.goBack} />
      <View style={styles.top}>
        <ExpiryBanner hours={screen.expiryHours} />
        <PhotoStrip photos={screen.photos} onOpen={screen.viewer.open} />
      </View>
      {screen.loadFailed ? <EmptyState message={t('loadError')} /> : null}
      {/* Same strategy on iOS and Android: with edge-to-edge the window never resizes for the keyboard. */}
      <KeyboardAvoidingView testID="chat-keyboard-avoider" style={styles.body} behavior="padding">
        <MessageList
          messages={screen.messages}
          photoUrls={screen.photoUrls}
          avatarUrls={screen.avatarUrls}
          hasMore={screen.hasMore}
          onLoadOlder={() => void screen.loadOlder()}
          onRetry={screen.retry}
          onLongPress={screen.select}
          onOpenPhoto={screen.viewer.open}
          onToggleLike={toggleLike}
          onOpenLikers={screen.openLikers}
          onReply={screen.startReply}
        />
        <ComposerDock>
          <ChatComposer
            followingHandles={screen.followingHandles}
            mentionableHandles={screen.mentionableHandles}
            myHandle={screen.myHandle}
            requestedHandles={screen.requestedHandles}
            onSend={screen.send}
            onPhoto={screen.photoFlow.openSheet}
            onVideo={screen.pickVideo}
            onFollow={screen.follow}
            replyingTo={screen.replyingTo}
            onCancelReply={screen.cancelReply}
          />
        </ComposerDock>
      </KeyboardAvoidingView>
      <ChatOverlays
        screen={screen}
        notice={notice}
        onNotice={setNotice}
        onToggleLike={toggleLike}
      />
    </SafeAreaView>
  );
}

type OverlaysProps = {
  screen: ReturnType<typeof useNightChatScreen>;
  notice: MessageNotice | null;
  onNotice: (notice: MessageNotice) => void;
  onToggleLike: (message: ChatMessage) => void;
};

function ChatOverlays({ screen, notice, onNotice, onToggleLike }: OverlaysProps) {
  const { t } = useTranslation('chat');
  const { t: tUi } = useTranslation('ui');
  const photoNotice = screen.photoFlow.notice;
  return (
    <>
      {notice ? (
        <Toast
          tone={notice === 'likeFailed' || notice === 'deleteFailed' ? 'info' : 'success'}
          message={t(`actions.${notice}`)}
        />
      ) : null}
      {photoNotice ? <Toast tone="info" message={tUi(`photoSource.${photoNotice}`)} /> : null}
      {screen.videoNotice ? (
        <Toast tone="info" message={tUi(`video.${screen.videoNotice}`)} />
      ) : null}
      <PhotoSourceSheet
        visible={screen.photoFlow.sheetOpen}
        onPick={(source) => void screen.photoFlow.choose(source)}
        onClose={screen.photoFlow.closeSheet}
        onDismiss={screen.photoFlow.onSheetDismiss}
      />
      <PhotoViewer
        photos={screen.viewer.photos}
        index={screen.viewer.index}
        onClose={screen.viewer.close}
      />
      <MessageActionsSheet
        message={screen.selected}
        onClose={() => screen.select(null)}
        onDone={onNotice}
        onToggleLike={onToggleLike}
        onReply={screen.startReply}
        onDelete={(message) => screen.deleteMessage(message, () => onNotice('deleteFailed'))}
      />
      <ChatLikersSheet message={screen.likersOf} onClose={() => screen.openLikers(null)} />
    </>
  );
}

function ChatHeader({ title, onBack }: { title: string; onBack: () => void }) {
  const { t } = useTranslation('chat');
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('back')}
        onPress={onBack}
        style={styles.back}
      >
        <Icon name="chevronLeft" />
      </Pressable>
      <View style={styles.titles}>
        <Text accessibilityRole="header" variant="display17" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="body13" color="textSecondary">
          {t('subtitle')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: spacing.xl },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
  },
  titles: { flex: 1, gap: spacing.xs },
  back: {
    width: heights.buttonMedium,
    height: heights.buttonMedium,
    borderRadius: heights.buttonMedium / 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: { gap: spacing.md },
  body: { flex: 1 },
});
