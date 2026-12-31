import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { CONTROL_ICON_SIZE, CONTROLS_WIDTH } from './MapControls';

type Props = { on: boolean; onToggle: () => void };

// Left side of the map, under the title. Off it is a round button like the ones on the right; on it grows into
// a pill that says what the map is showing, so nobody wonders where the other venues went.
export function FriendsSpotsToggle({ on, onToggle }: Props) {
  const { t } = useTranslation('map');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('friendsSpots.a11y')}
      accessibilityState={{ selected: on }}
      onPress={onToggle}
      style={[styles.button, on ? styles.on : null]}
    >
      <Icon name="contacts" size={CONTROL_ICON_SIZE} color={on ? 'going' : 'text'} />
      {on ? <Text variant="body13">{t('friendsSpots.label')}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minWidth: CONTROLS_WIDTH,
    height: CONTROLS_WIDTH,
    marginLeft: spacing.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.overlay,
  },
  on: { paddingHorizontal: spacing.lg, borderColor: colors.going },
});
