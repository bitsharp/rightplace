import { useLocalSearchParams } from 'expo-router';

import { UserConnectionsScreen } from '@/features/friends/screens/UserConnectionsScreen';

export default function UserConnectionsRoute() {
  const { handle, list } = useLocalSearchParams<{ handle: string; list?: string }>();
  return (
    <UserConnectionsScreen
      handle={handle}
      list={list === 'following' ? 'following' : 'followers'}
    />
  );
}
