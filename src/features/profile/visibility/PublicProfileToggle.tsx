import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { Toggle } from '@/components/ui/Toggle';
import { spacing } from '@/theme/tokens';

import { useProfileVisibility } from './useProfileVisibility';

type Props = { userId: string; initial: boolean };

// Miro, Dec 2026: "Profilo pubblico". On: anyone sees bio, photo, counters and public posts. Following still needs
// my OK, because a follow also shows where I go tonight.
export function PublicProfileToggle({ userId, initial }: Props) {
  const { t } = useTranslation('profile');
  const visibility = useProfileVisibility(userId, initial);
  return (
    <View style={styles.field}>
      <Toggle
        icon="globe"
        title={t('visibility.title')}
        description={visibility.isPublic ? t('visibility.publicBody') : t('visibility.privateBody')}
        value={visibility.isPublic}
        onValueChange={visibility.setPublic}
      />
      {visibility.error ? <Text color="error">{t(`errors:rpc.${visibility.error}`)}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({ field: { gap: spacing.sm } });
