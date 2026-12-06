import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { FriendFaces } from '@/components/app/FriendFaces';
import { Text } from '@/components/ui/Text';
import { heights, spacing } from '@/theme/tokens';

import type { VenueFriend } from '../api';
import { faceOf } from './FriendsGoing';

type Props = {
  friends: readonly VenueFriend[];
  // Signed photos by user id, one batch per screen; missing = initial (the server decides, principle 1).
  urls: Record<string, string>;
  // Opens the friends list (the existing tab): the venue page has no list of its own to grow.
  onSeeAll: () => void;
  // A face opens that friend's profile.
  onOpenFriend: (handle: string) => void;
};

const MAX_FACES = 6;
const FACE_SIZE = 40;

// "I tuoi amici": the faces of the accepted follows going tonight (principle 6: the server filters; principle 1:
// photos as signed). Nothing at all when nobody goes; "Vedi tutti" only when the faces do not show everyone.
export function FriendsStrip({ friends, urls, onSeeAll, onOpenFriend }: Props) {
  const { t } = useTranslation('venue');
  if (friends.length === 0) return null;
  return (
    <View style={styles.block}>
      <View style={styles.titleRow}>
        <Text variant="display17">{t('friends.title')}</Text>
        {friends.length > MAX_FACES ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('friends.seeAll')}
            onPress={onSeeAll}
            style={styles.seeAll}
          >
            <Text variant="body13Medium" color="going">
              {t('friends.seeAll')}
            </Text>
          </Pressable>
        ) : null}
      </View>
      <FriendFaces
        friends={friends.map(faceOf)}
        urls={urls}
        max={MAX_FACES}
        size={FACE_SIZE}
        onPressFace={onOpenFriend}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  seeAll: { minHeight: heights.minTapTarget, justifyContent: 'center' },
});
