import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  // The map's bottom padding (carousel + tab bar): the pin marks the centre of the area left visible.
  bottomInset: number;
  // Where the card sits: just above the floating tab bar (the carousel is hidden meanwhile).
  cardBottom: number;
  onConfirm: () => void;
  onCancel: () => void;
};

const PIN = 22;

// "+" of the tab bar: the user drags the map under a fixed pin, then "Crea qui" opens the usual night sheet.
export function SpotPickOverlay({ bottomInset, cardBottom, onConfirm, onCancel }: Props) {
  const { t } = useTranslation('spots');
  return (
    <>
      <View
        testID="spot-pick-centre"
        pointerEvents="none"
        style={[styles.centre, { paddingBottom: bottomInset }]}
      >
        <View testID="spot-pick-pin" style={styles.pin} />
        <View style={styles.stem} />
      </View>
      <View testID="spot-pick-card" style={[styles.card, { bottom: cardBottom }]}>
        <Text variant="body14" style={styles.hint}>
          {t('pick.hint')}
        </Text>
        <View style={styles.actions}>
          <Button
            label={t('pick.cancel')}
            variant="ghost"
            size="md"
            onPress={onCancel}
            style={styles.action}
          />
          <Button label={t('pick.confirm')} size="md" onPress={onConfirm} style={styles.action} />
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  centre: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The tip of the stem is the chosen point: lift the pin by its own height so the tip sits on the centre.
  pin: {
    width: PIN,
    height: PIN,
    marginTop: -2 * PIN,
    borderRadius: radius.pill,
    borderWidth: 3,
    borderColor: colors.text,
    backgroundColor: colors.going,
  },
  stem: { width: 2, height: PIN, backgroundColor: colors.text },
  card: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    gap: spacing.md,
    padding: spacing.lg,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  hint: { textAlign: 'center' },
  actions: { flexDirection: 'row', gap: spacing.sm },
  action: { flex: 1 },
});
