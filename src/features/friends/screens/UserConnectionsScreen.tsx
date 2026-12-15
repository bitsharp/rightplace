import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmptyState } from '@/components/ui/EmptyState';
import { Screen } from '@/components/ui/Screen';
import { BackHeader } from '@/features/profile/components/BackHeader';
import { formatHandle } from '@/features/profile/domain/handle';
import { useOpenProfile } from '@/features/profile/useOpenProfile';

import type { Connection, ConnectionList } from '../api';
import { listStyles } from '../components/listStyles';
import { PersonRow } from '../components/PersonRow';
import { usePublicProfile, useUserConnections } from '../hooks';
import { useFollowActions } from '../useFollowActions';

type Props = { handle: string; list: ConnectionList };

// A friend's followers or following (Miro, Dec 2026). The server opens them only to that person's accepted
// followers (principle 6): anyone else gets an error, shown as "private". Rows are public identity only.
export function UserConnectionsScreen({ handle, list }: Props) {
  const { t } = useTranslation('friends');
  const person = usePublicProfile(handle).data;
  const rows = useUserConnections(person?.userId, list);
  const title =
    list === 'followers'
      ? t('connections.followersTitle', { handle: formatHandle(handle) })
      : t('connections.followingTitle', { handle: formatHandle(handle) });
  return (
    <Screen scroll>
      <BackHeader title={title} fallback="/friends" />
      {rows.isError ? <EmptyState message={t('connections.closed')} /> : null}
      {rows.data?.length === 0 ? <EmptyState message={t('connections.empty')} /> : null}
      {rows.data ? <ConnectionRows rows={rows.data} /> : null}
    </Screen>
  );
}

function ConnectionRows({ rows }: { rows: Connection[] }) {
  const actions = useFollowActions();
  const openProfile = useOpenProfile();
  return (
    <View style={listStyles.list}>
      {rows.map((row) => (
        <PersonRow
          key={row.userId}
          person={row}
          followState={row.followState}
          followsMe={row.followsMe}
          // no follow button on my own row
          onAction={row.isMe ? undefined : actions.run}
          onPress={() => openProfile({ handle: row.handle, isMine: row.isMe })}
        />
      ))}
    </View>
  );
}
