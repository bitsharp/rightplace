import { useRouter } from 'expo-router';
import { Tabs, type BottomTabBarProps } from 'expo-router/js-tabs';

import { isTabName, TAB_NAMES, TabBar } from '@/components/app/TabBar';
import { useSession } from '@/features/auth/useSession';
import { useFollowRequestsCount } from '@/features/friends/hooks';
import { canPost } from '@/features/posts/domain/canPost';
import { usePostTarget } from '@/features/posts/hooks';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';

function RouterTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const current = state.routes[state.index]?.name ?? 'map';
  const select = (name: string) => {
    const route = state.routes.find((candidate) => candidate.name === name);
    if (route) navigateToTab(route.key);
  };
  const requests = useFollowRequestsCount();
  const router = useRouter();
  // The guided tour points at the "+" once there is a night to tell (same rule as the post screen).
  const postable = canPost(usePostTarget().data);
  const { profile, userId } = useSession();
  const avatars = useAvatarUrls([userId]);
  return (
    <TabBar
      active={isTabName(current) ? current : 'map'}
      onSelect={select}
      me={{ initial: profile?.handle.charAt(0) ?? '', photo: avatarPhotoFor(avatars, userId) }}
      badges={{ friends: requests.data ?? 0 }}
      onPost={() => router.push('/post/new')}
      postHighlight={postable}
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
