import { StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { ProfileLink } from '@/components/ui/ProfileLink';
import { Text } from '@/components/ui/Text';
import { avatarIntent } from '@/features/friends/domain/avatarColor';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, radius, spacing } from '@/theme/tokens';

type Liker = { userId: string; handle: string };

type Props = {
  likers: Liker[];
  // Signed profile photos by user id: only the ones the server lets me see; the rest keep the initial.
  avatarUrls: Record<string, string>;
  onOpenProfile: (handle: string) => void;
};

// "Piace a": one row per person (avatar and @handle). Used for posts, comments and chat messages; whoever may see
// the content may see this list, and the server already left out blocked people.
export function LikerRows({ likers, avatarUrls, onOpenProfile }: Props) {
  return (
    <>
      {likers.map((liker) => (
        <View key={liker.userId} style={styles.row}>
          <ProfileLink handle={liker.handle} onPress={() => onOpenProfile(liker.handle)}>
            <Avatar
              intent={avatarIntent(liker.handle)}
              size={36}
              initial={liker.handle.replace(/^@/, '').charAt(0)}
              photo={avatarPhotoFor(avatarUrls, liker.userId)}
              enlarge="longPress"
              onPress={() => onOpenProfile(liker.handle)}
            />
          </ProfileLink>
          <ProfileLink
            handle={liker.handle}
            onPress={() => onOpenProfile(liker.handle)}
            style={styles.handle}
          >
            <Text variant="body15Strong">{formatHandle(liker.handle)}</Text>
          </ProfileLink>
        </View>
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  handle: { flex: 1 },
});
