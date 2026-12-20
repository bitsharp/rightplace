import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { colors, fonts, heights, radius, spacing } from '@/theme/tokens';

import { TapTarget } from './TapTarget';

type Props = {
  title: string;
  venueName: string;
  // Optional: on the map a single tap area around the whole marker handles the tap (MarkerTapArea).
  onPress?: () => void;
};

// A night listed on Xceed (Luca, Dec 20). Not a declaration: neutral colours and no number, so it is never mistaken
// for the "stasera" hot spots (principle 11) nor for a sponsored night (principle 9).
export function XceedSpot({ title, venueName, onPress }: Props) {
  const { t } = useTranslation('ui');
  return (
    <TapTarget
      accessibilityRole="button"
      accessibilityLabel={t('xceedSpot.a11y', { title, venue: venueName })}
      onPress={onPress}
      style={styles.hit}
    >
      <View testID="xceed-spot" style={styles.tag}>
        <Text variant="label10" color="textSecondary" style={styles.label}>
          {t('xceedSpot.label')}
        </Text>
        <Text variant="body12" numberOfLines={1} style={styles.title}>
          {title}
        </Text>
      </View>
    </TapTarget>
  );
}

const MAX_TITLE_WIDTH = 120;

const styles = StyleSheet.create({
  hit: { minHeight: heights.minTapTarget, alignItems: 'center', justifyContent: 'center' },
  tag: {
    maxWidth: MAX_TITLE_WIDTH + spacing.lg,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.segmented,
    borderWidth: 1.5,
    borderColor: colors.text,
    backgroundColor: colors.surface,
    gap: 1,
  },
  label: { fontFamily: fonts.monoBold },
  title: { color: colors.text, maxWidth: MAX_TITLE_WIDTH },
});
