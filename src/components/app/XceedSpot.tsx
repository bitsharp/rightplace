import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { colors, glow, heights } from '@/theme/tokens';

import { TapTarget } from './TapTarget';

type Props = {
  title: string;
  venueName: string;
  // Optional: on the map a single tap area around the whole marker handles the tap (MarkerTapArea).
  onPress?: () => void;
};

const DIAMETER = 22;

// A venue with a night listed on Xceed (Luca, Dec 20: "un pallino come gli altri", "dello stesso colore degli altri").
// Same purple as the hot spots but without a number: it is not a declaration (principle 11) nor a sponsored night
// (principle 9), so no band and no SPONSORIZZATA label.
export function XceedSpot({ title, venueName, onPress }: Props) {
  const { t } = useTranslation('ui');
  return (
    <TapTarget
      accessibilityRole="button"
      accessibilityLabel={t('xceedSpot.a11y', { title, venue: venueName })}
      onPress={onPress}
      style={styles.hit}
    >
      <View testID="xceed-spot" style={[styles.dot, glow]} />
    </TapTarget>
  );
}

const styles = StyleSheet.create({
  hit: {
    minWidth: heights.minTapTarget,
    minHeight: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: DIAMETER,
    height: DIAMETER,
    borderRadius: DIAMETER / 2,
    borderWidth: 2,
    borderColor: colors.going,
    backgroundColor: colors.goingTint,
    shadowColor: colors.going,
  },
});
