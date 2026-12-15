import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { rowStyles } from '@/components/app/VenueRow';
import { Avatar } from '@/components/ui/Avatar';
import { EmptyState } from '@/components/ui/EmptyState';
import { SearchField } from '@/components/ui/SearchField';
import { Text } from '@/components/ui/Text';
import { Toast } from '@/components/ui/Toast';
import { avatarIntent } from '@/features/friends/domain/avatarColor';
import { useFollowers, useFollowing } from '@/features/friends/hooks';
import { formatHandle } from '@/features/profile/domain/handle';
import { spacing } from '@/theme/tokens';

import { matchFriends, type Messageable } from '../domain/friendSearch';
import { useStartDm } from '../useStartDm';

type Props = {
  // true while there is text: the screen hides its lists so the results are the only thing shown.
  onActiveChange: (active: boolean) => void;
};

// "Search a friend" at the top of the Chat tab (Miro, Dec 2026): only people I can write to, from my own
// lists; a tap opens (or creates) the conversation.
export function DmFriendSearch({ onActiveChange }: Props) {
  const { t } = useTranslation('dm');
  const [query, setQuery] = useState('');
  const following = useFollowing();
  const followers = useFollowers();
  const dm = useStartDm();
  const results = matchFriends(following.data ?? [], followers.data ?? [], query);
  const active = query.trim() !== '';
  useEffect(() => onActiveChange(active), [active, onActiveChange]);
  return (
    <View style={styles.box}>
      <SearchField
        label={t('search.label')}
        placeholder={t('search.placeholder')}
        value={query}
        onChangeText={setQuery}
      />
      {active && results.length === 0 ? <EmptyState message={t('search.empty')} /> : null}
      {results.map((person) => (
        <FriendResult key={person.userId} person={person} onPress={() => dm.start(person)} />
      ))}
      {dm.error ? <Toast message={t('profile.openError')} /> : null}
    </View>
  );
}

function FriendResult({ person, onPress }: { person: Messageable; onPress: () => void }) {
  const { t } = useTranslation('dm');
  const handle = formatHandle(person.handle);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('search.a11yWrite', { handle })}
      onPress={onPress}
      style={rowStyles.row}
    >
      <Avatar intent={avatarIntent(person.handle)} initial={handle.charAt(1)} />
      <Text variant="body15Strong" numberOfLines={1} ellipsizeMode="tail" style={styles.name}>
        {handle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.md },
  name: { flex: 1, minWidth: 0 },
});
