import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { LikerRows } from '@/components/app/LikerRows';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

import type { PostLiker } from '../domain/types';

type Props = {
  likers: PostLiker[] | undefined;
  failed: boolean;
  // Signed profile photos by user id: only the ones the server lets me see; the rest keep the initial.
  avatarUrls: Record<string, string>;
  onOpenProfile: (handle: string) => void;
};

// "Piace a": shown to the author of the post only. Everyone in it can already see the post (accepted followers).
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
      <LikerRows likers={likers ?? []} avatarUrls={avatarUrls} onOpenProfile={onOpenProfile} />
    </View>
  );
}

const styles = StyleSheet.create({ section: { gap: spacing.sm } });
