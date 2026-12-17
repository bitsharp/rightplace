import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { FollowStateButton, type FollowAction } from '@/components/app/FriendRow';
import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import {
  EnlargeablePhoto,
  type ProfileStory,
} from '@/features/profile/components/EnlargeablePhoto';
import { ProfileHeader } from '@/features/profile/components/ProfileHeader';
import { TourAnchor } from '@/features/tour/components/TourAnchor';
import { formatHandle } from '@/features/profile/domain/handle';
import type { ProfileSummary } from '@/features/profile/summary/api';
import { colors, heights, spacing } from '@/theme/tokens';

import type { ConnectionList, SearchResult } from '../api';
import { avatarIntent } from '../domain/avatarColor';
import { usePersonMeta } from '../usePersonMeta';

type Props = {
  person: SearchResult;
  summary: ProfileSummary | null | undefined;
  avatarPhoto?: AvatarPhoto;
  onAction: (userId: string, action: FollowAction) => void;
  onMore: () => void;
  // Only for people linked to me by an accepted follow; absent = no button.
  onMessage?: () => void;
  // Their story of the last 24 h, when I may see it: a ring on the photo that opens it.
  story?: ProfileStory | null;
};

// Public identity (handle, age band, gender) for everyone; counters only if the server released them (accepted
// follow), and only then they open the lists: the server checks the same follow again (principle 6).
export function PublicProfileHeader({
  person,
  summary,
  avatarPhoto,
  onAction,
  onMore,
  onMessage,
  story,
}: Props) {
  const { t } = useTranslation('friends');
  const { t: tDm } = useTranslation('dm');
  const meta = usePersonMeta();
  const openList = useOpenConnections(person.handle, summary);
  return (
    <ProfileHeader
      handle={person.handle}
      meta={meta(person)}
      bio={summary?.bio}
      avatar={
        <EnlargeablePhoto photo={avatarPhoto} size={86} story={story}>
          <Avatar
            intent={avatarIntent(person.handle)}
            initial={formatHandle(person.handle).charAt(1)}
            size={86}
            photo={avatarPhoto}
          />
        </EnlargeablePhoto>
      }
      counters={{
        posts: summary?.postsCount ?? null,
        followers: summary?.followersCount ?? null,
        following: summary?.followingCount ?? null,
      }}
      onOpenFollowers={openList('followers')}
      onOpenFollowing={openList('following')}
    >
      <View style={styles.actions}>
        <FollowStateButton
          handle={person.handle}
          followState={person.followState}
          followsMe={person.followsMe}
          onAction={(action) => onAction(person.userId, action)}
          layout="fill"
        />
        {onMessage ? (
          <TourAnchor id="profile.message" testID="message-slot" style={styles.mainAnchor}>
            <Button
              label={tDm('profile.message')}
              variant="secondary"
              size="md"
              style={styles.main}
              onPress={onMessage}
            />
          </TourAnchor>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('publicProfile.more')}
          onPress={onMore}
          style={styles.more}
        >
          <Text variant="body16Strong" accessible={false}>
            {'\u22EF'}
          </Text>
        </Pressable>
      </View>
    </ProfileHeader>
  );
}

function useOpenConnections(handle: string, summary: ProfileSummary | null | undefined) {
  const router = useRouter();
  return (list: ConnectionList) => {
    const count = list === 'followers' ? summary?.followersCount : summary?.followingCount;
    if (count === null || count === undefined) return undefined;
    return () => router.push(`/connections/${handle}?list=${list}`);
  };
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mainAnchor: { flex: 1, minWidth: 0 },
  main: { paddingHorizontal: spacing.md },
  more: {
    width: heights.minTapTarget,
    height: heights.minTapTarget,
    borderRadius: heights.minTapTarget / 2,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
