import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { LikerFollowRows } from '@/features/friends/components/LikerFollowRows';
import { spacing } from '@/theme/tokens';

import type { PostLiker } from '../domain/types';

type Props = {
  likers: PostLiker[] | undefined;
  failed: boolean;
  // Signed profile photos by user id: only the ones the server lets me see; the rest keep the initial.
  avatarUrls: Record<string, string>;
  onOpenProfile: (liker: PostLiker) => void;
};

// "Piace a" with the follow button. Everyone in it can already see the post (accepted followers of the author).
export function PostLikers({ likers, failed, avatarUrls, onOpenProfile }: Props) {
  const { t } = useTranslation('feed');
  return (
    <View testID="post-likers" style={styles.section}>
      <Text accessibilityRole="header" variant="display17">
        {t('post.likedBy')}
      </Text>
      {failed ? <Text color="textSecondary">{t('post.likersError')}</Text> : null}
      {!failed && likers?.length === 0 ? (
        <Text color="textSecondary">{t('post.noLikes')}</Text>
      ) : null}
      <LikerFollowRows
        likers={likers ?? []}
        avatarUrls={avatarUrls}
        onOpenProfile={onOpenProfile}
      />
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
