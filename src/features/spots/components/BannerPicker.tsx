import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { radius, spacing } from '@/theme/tokens';

type Props = {
  uri: string | null;
  failed: boolean;
  onPick: () => void;
  onRemove: () => void;
};

// Optional banner of the night (Miro, Dec 2026): never a required step, so the 3-tap check-in stays (principle 10).
export function BannerPicker({ uri, failed, onPick, onRemove }: Props) {
  const { t } = useTranslation('spots');
  const { t: tUi } = useTranslation('ui');
  return (
    <View style={styles.box}>
      {uri ? (
        <View style={styles.row}>
          <Image
            testID="spot-banner-preview"
            source={{ uri }}
            style={styles.preview}
            contentFit="cover"
          />
          <Button label={t('sheet.bannerRemove')} variant="ghost" size="md" onPress={onRemove} />
        </View>
      ) : (
        <Button label={t('sheet.bannerAdd')} variant="secondary" size="md" onPress={onPick} />
      )}
      {failed ? (
        <Text variant="body12" color="error">
          {tUi('photoSource.failed')}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  preview: { flex: 1, height: 96, borderRadius: radius.card },
});
