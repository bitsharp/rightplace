import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';

import { LikerRows } from '@/components/app/LikerRows';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { spacing } from '@/theme/tokens';

import { useCommentLikers } from '../hooks';

type Props = { commentId: string; onBack: () => void; onOpenProfile: (handle: string) => void };

// Who liked a comment. It replaces the list inside the same sheet (one Modal only), like the comment actions.
export function CommentLikersView({ commentId, onBack, onOpenProfile }: Props) {
  const { t } = useTranslation('feed');
  const likers = useCommentLikers(commentId);
  const avatarUrls = useAvatarUrls((likers.data ?? []).map((liker) => liker.userId));
  return (
    <View testID="comment-likers" style={styles.body}>
      <View style={styles.header}>
        <Text accessibilityRole="header" variant="display17">
          {t('comments.likedBy')}
        </Text>
        <Button label={t('comments.back')} variant="ghost" size="md" onPress={onBack} />
      </View>
      {likers.isError ? <Text color="textSecondary">{t('comments.likersError')}</Text> : null}
      {!likers.isError && likers.data?.length === 0 ? (
        <Text color="textSecondary">{t('comments.noLikes')}</Text>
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
