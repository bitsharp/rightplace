import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { isTabName, TAB_NAMES, TabBar } from '@/components/app/TabBar';
import { useSession } from '@/features/auth/useSession';
import { useFollowRequestsCount } from '@/features/friends/hooks';
import { useDmUnreadCount } from '@/features/dm/hooks';
import { useUnreadChatCount } from '@/features/notifications/hooks';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { useSpotPick } from '@/features/spots/store/spotPickStore';

function RouterTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const current = state.routes[state.index]?.name ?? 'map';
  const select = (name: string) => {
    const route = state.routes.find((candidate) => candidate.name === name);
    if (route) navigateToTab(route.key);
  };
  const requests = useFollowRequestsCount();
  const unreadChats = useUnreadChatCount() + useDmUnreadCount();
  const { profile, userId } = useSession();
  const avatars = useAvatarUrls([userId]);
  const startPicking = useSpotPick((pick) => pick.start);
  // "+" creates a night: the map opens with the pin, the usual sheet follows "Crea qui".
  const create = () => {
    startPicking();
    select('map');
  };
  return (
    <TabBar
      active={isTabName(current) ? current : 'map'}
      onSelect={select}
      me={{ initial: profile?.handle.charAt(0) ?? '', photo: avatarPhotoFor(avatars, userId) }}
      badges={{ friends: requests.data ?? 0, chat: unreadChats }}
      onCreate={create}
    />
  );
}

export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <RouterTabBar {...props} />}>
      {TAB_NAMES.map((name) => (
        <Tabs.Screen key={name} name={name} />
      ))}
    </Tabs>
  );
}
