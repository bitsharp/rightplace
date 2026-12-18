import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { avatarIntent } from '@/features/friends/domain/avatarColor';
import { colors, spacing } from '@/theme/tokens';

type Props = {
  // "3 likes", already translated by the caller (posts and chat have their own namespaces).
  label: string;
  accessibilityLabel: string;
  topLiker: { handle: string };
  // Only when the server signed the photo for me (linked users); otherwise the initial.
  photo?: AvatarPhoto;
  onPress: () => void;
};

// The line under a comment or a chat message: a small avatar of the latest liker with a heart, and the count.
// Tapping or holding it opens the list of who liked.
export function LikeSummary({ label, accessibilityLabel, topLiker, photo, onPress }: Props) {
  return (
    <Pressable
      testID="like-summary"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={spacing.sm}
      onPress={onPress}
      // A long press opens the same list, where whoever liked can be followed (Dec 2026, like Instagram).
      onLongPress={onPress}
      style={styles.row}
    >
      <View style={styles.avatar}>
        <Avatar
          intent={avatarIntent(topLiker.handle)}
          size={18}
          initial={topLiker.handle.replace(/^@/, '').charAt(0)}
          photo={photo}
          enlarge="longPress"
          onPress={onPress}
        />
        <View style={styles.badge}>
          <Icon name="heart" size={10} color="going" filled />
        </View>
      </View>
      <Text variant="body12" color="textSecondary">
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  avatar: { width: 24, height: 18 },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: -2,
    borderRadius: 7,
    padding: 1,
    backgroundColor: colors.background,
  },
});
