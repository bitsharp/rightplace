import { StyleSheet, View } from 'react-native';

import { LinkedText } from '@/components/ui/LinkedText';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = { text: string; minHeight: number };

// A text-only post takes the place of the photo: a gradient stand-in there read as a blurred picture
// (tester feedback, Miro board Dec 2026), so the words themselves fill the frame.
export function TextPostPanel({ text, minHeight }: Props) {
  return (
    <View testID="text-post-panel" style={[styles.panel, { minHeight }]}>
      <LinkedText text={text} variant="display17" style={styles.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    justifyContent: 'center',
    padding: spacing.xl,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.goingBorder,
    backgroundColor: colors.goingTint,
  },
  text: { textAlign: 'center' },
});
