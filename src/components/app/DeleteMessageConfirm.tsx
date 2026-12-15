import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

type Props = { onConfirm: () => void; onCancel: () => void };

// Shared by the night chat and DMs: deleting my message removes it for everyone, with no "deleted" placeholder.
export function DeleteMessageConfirm({ onConfirm, onCancel }: Props) {
  const { t } = useTranslation('ui');
  return (
    <View style={styles.body}>
      <Text variant="display17">{t('messageDelete.title')}</Text>
      <Text color="textSecondary">{t('messageDelete.body')}</Text>
      <Button label={t('messageDelete.confirm')} variant="danger" onPress={onConfirm} />
      <Button label={t('messageDelete.cancel')} variant="ghost" onPress={onCancel} />
    </View>
  );
}

const styles = StyleSheet.create({ body: { gap: spacing.md } });
