import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { heights, spacing } from '@/theme/tokens';

// The way back from the screens opened from a profile (edit, followers, following, a person's profile).
type Props = {
  title: string;
  fallback?: '/profile' | '/profile/edit' | '/friends' | '/feed' | '/map';
};

export function BackHeader({ title, fallback = '/profile' }: Props) {
  const { t } = useTranslation('profile');
  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('lists.back')}
        hitSlop={8}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        style={styles.button}
      >
        <Icon name="chevronLeft" />
      </Pressable>
      {/* One line: a long venue name must not run under a button on the right of the header. */}
      <Text accessibilityRole="header" variant="display17" numberOfLines={1} style={styles.title}>
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { flexShrink: 1 },
  button: {
    width: heights.minTapTarget,
    height: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
