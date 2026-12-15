import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

type Props = { canPost: boolean; onPost: () => void };

// An empty profile invites the first post (Miro, Dec 2026). Posting needs a recent declaration (canPost),
// so without one the card says how to get there instead of offering a button that would fail.
export function EmptyPostsInvite({ canPost, onPost }: Props) {
  const { t } = useTranslation('profile');
  return (
    <Card testID="empty-posts-invite" tone="dashed" style={styles.card}>
      <Text variant="body15Strong">{t('posts.inviteTitle')}</Text>
      <Text variant="body13" color="textSecondary">
        {canPost ? t('posts.emptyMine') : t('posts.inviteNeedsNight')}
      </Text>
      {canPost ? <Button label={t('posts.inviteCta')} size="md" onPress={onPost} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ card: { padding: spacing.lg, gap: spacing.md } });
