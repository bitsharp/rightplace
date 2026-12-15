import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { rowStyles } from '@/components/app/VenueRow';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { useFollowers, useRemoveFollower, useRequestFollow } from '@/features/friends/hooks';
import { avatarIntent } from '@/features/friends/domain/avatarColor';
import { usePersonMeta } from '@/features/friends/usePersonMeta';
import { spacing } from '@/theme/tokens';

import { avatarPhotoFor } from '../avatar/avatarPhoto';
import { useAvatarUrls } from '../avatar/hooks';
import { formatHandle } from '../domain/handle';

// "Remove" is silent: the removed follower is not told, and stops seeing anything of mine at once.
export function FollowersSection() {
  const { t } = useTranslation('profile');
  const meta = usePersonMeta();
  const followers = useFollowers();
  const remove = useRemoveFollower();
  const followBack = useFollowBack();
  const router = useRouter();
  const openPerson = (personHandle: string) =>
    router.push({ pathname: '/u/[handle]', params: { handle: personHandle } });
  // Only followers I follow back show their photo: the server decides, the others keep the initial.
  const avatars = useAvatarUrls(followers.data?.map((person) => person.userId) ?? []);
  if (!followers.data) return null;
  return (
    <View style={styles.section}>
      <MonoLabel tone="maybe">{t('followers.title')}</MonoLabel>
      {followers.data.length === 0 ? <EmptyState message={t('followers.empty')} /> : null}
      {followers.data.map((person) => {
        const handle = formatHandle(person.handle);
        return (
          <View key={person.userId} style={rowStyles.row}>
            <Pressable
              accessibilityRole="link"
              accessibilityLabel={handle}
              onPress={() => openPerson(person.handle)}
              style={styles.person}
            >
              <Avatar
                intent={avatarIntent(person.handle)}
                initial={handle.charAt(1)}
                photo={avatarPhotoFor(avatars, person.userId)}
                enlarge="longPress"
                onPress={() => openPerson(person.handle)}
              />
              <View style={rowStyles.texts}>
                <Text variant="body15Strong" numberOfLines={1} ellipsizeMode="tail">
                  {handle}
                </Text>
                <Text variant="body12" color="textSecondary" numberOfLines={1} ellipsizeMode="tail">
                  {meta(person)}
                </Text>
              </View>
            </Pressable>
            {person.iFollow ? null : (
              <FollowBackButton
                handle={handle}
                requested={followBack.requested.has(person.userId)}
                onPress={() => followBack.request(person.userId)}
              />
            )}
            <Button
              label={t('followers.remove')}
              accessibilityLabel={t('followers.a11yRemove', { handle })}
              variant="ghost"
              size="md"
              onPress={() => remove.mutate(person.userId)}
            />
          </View>
        );
      })}
    </View>
  );
}

// The request goes out at once; the row shows "Request sent" until the list is read again.
function useFollowBack() {
  const requestFollow = useRequestFollow();
  const [requested, setRequested] = useState<ReadonlySet<string>>(new Set());
  const request = (userId: string) => {
    setRequested((current) => new Set(current).add(userId));
    requestFollow.mutate(userId);
  };
  return { requested, request };
}

type FollowBackProps = { handle: string; requested: boolean; onPress: () => void };

function FollowBackButton({ handle, requested, onPress }: FollowBackProps) {
  const { t } = useTranslation('ui');
  if (requested) {
    return (
      <Text variant="body12" color="textSecondary">
        {t('follow.requested')}
      </Text>
    );
  }
  return (
    <Button
      label={t('follow.followBack')}
      accessibilityLabel={t('follow.a11yRequest', { handle })}
      size="md"
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  person: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
