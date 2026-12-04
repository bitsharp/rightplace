import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LikerRows } from '@/components/app/LikerRows';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { useOpenProfile, type ProfileTarget } from '@/features/profile/useOpenProfile';
import { useAfterModalDismiss } from '@/lib/useAfterModalDismiss';
import { spacing } from '@/theme/tokens';

import type { ChatMessage } from '../domain/messages';
import { useChatMessageLikers } from '../likeHooks';

type Props = { message: ChatMessage | null; onClose: () => void };

// "Piace a": who liked a message. Only people I may see in that room come back from the server, handles only.
export function ChatLikersSheet({ message, onClose }: Props) {
  const openProfile = useOpenProfile();
  // Same rule as the other sheets: on iOS the navigation runs only once the Modal is gone.
  const deferred = useAfterModalDismiss<ProfileTarget>(openProfile);
  return (
    <Sheet visible={message !== null} onClose={onClose} onDismiss={deferred.onDismiss}>
      {message ? (
        <Likers
          key={message.id}
          messageId={message.id}
          onClose={onClose}
          onOpenProfile={(handle) => {
            deferred.request({ handle, isMine: false });
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

type LikersProps = {
  messageId: string;
  onClose: () => void;
  onOpenProfile: (handle: string) => void;
};

function Likers({ messageId, onClose, onOpenProfile }: LikersProps) {
  const { t } = useTranslation('chat');
  const likers = useChatMessageLikers(messageId);
  const avatarUrls = useAvatarUrls((likers.data ?? []).map((liker) => liker.userId));
  return (
    <View testID="chat-likers" style={styles.body}>
      <View style={styles.header}>
        <Text accessibilityRole="header" variant="display17">
          {t('likedBy')}
        </Text>
        <Button label={t('close')} variant="ghost" size="md" onPress={onClose} />
      </View>
      {likers.isError ? <Text color="textSecondary">{t('likersError')}</Text> : null}
      {!likers.isError && likers.data?.length === 0 ? (
        <Text color="textSecondary">{t('noLikes')}</Text>
      ) : null}
      <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
        <LikerRows
          likers={likers.data ?? []}
          avatarUrls={avatarUrls}
          onOpenProfile={onOpenProfile}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  list: { maxHeight: 320 },
  listContent: { gap: spacing.sm },
});
