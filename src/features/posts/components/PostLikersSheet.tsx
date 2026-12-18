import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { useOpenProfile, type ProfileTarget } from '@/features/profile/useOpenProfile';
import { useAfterModalDismiss } from '@/lib/useAfterModalDismiss';
import { spacing } from '@/theme/tokens';

import type { FeedPost } from '../domain/types';
import { usePostLikers } from '../hooks';
import { PostLikers } from './PostLikers';

type Props = { post: FeedPost | null; onClose: () => void };

// "Piace a" from the feed (Dec 2026, like Instagram): who liked the post, with the follow button. Whoever sees the
// post may see this list; the server decides.
export function PostLikersSheet({ post, onClose }: Props) {
  const openProfile = useOpenProfile();
  // Same rule as the other sheets: on iOS the navigation runs only once the Modal is gone.
  const deferred = useAfterModalDismiss<ProfileTarget>(openProfile);
  return (
    <Sheet visible={post !== null} onClose={onClose} onDismiss={deferred.onDismiss}>
      {post ? (
        <Likers
          key={post.id}
          postId={post.id}
          onClose={onClose}
          onOpenProfile={(target) => {
            deferred.request(target);
            onClose();
          }}
        />
      ) : null}
    </Sheet>
  );
}

type LikersProps = {
  postId: string;
  onClose: () => void;
  onOpenProfile: (target: ProfileTarget) => void;
};

function Likers({ postId, onClose, onOpenProfile }: LikersProps) {
  const { t } = useTranslation('feed');
  const likers = usePostLikers(postId, true);
  const avatarUrls = useAvatarUrls((likers.data ?? []).map((liker) => liker.userId));
  return (
    <View testID="post-likers-sheet" style={styles.body}>
      <View style={styles.close}>
        <Button label={t('post.close')} variant="ghost" size="md" onPress={onClose} />
      </View>
      <ScrollView style={styles.list}>
        <PostLikers
          likers={likers.data}
          failed={likers.isError}
          avatarUrls={avatarUrls}
          onOpenProfile={(liker) => onOpenProfile({ handle: liker.handle, isMine: liker.isMe })}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.sm },
  close: { alignItems: 'flex-end' },
  list: { maxHeight: 420 },
});
