import { useTranslation } from 'react-i18next';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarInset } from '@/components/app/tabBarInset';
import { TopBar } from '@/components/app/TopBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { useSession } from '@/features/auth/useSession';
import { PostGrid } from '@/features/posts/components/PostGrid';
import { ProfileGridOverlays } from '@/features/posts/components/ProfileGridOverlays';
import { useProfileGrid } from '@/features/posts/useProfileGrid';
import { useTopBar } from '@/features/posts/useTopBar';
import { colors } from '@/theme/tokens';

import { EmptyPostsInvite } from '../components/EmptyPostsInvite';
import { MyProfileHeader } from '../components/MyProfileHeader';
import { useProfileSummary } from '../summary/hooks';

// Schermata 13, Instagram style: the top bar, my header (photo, counters, buttons) and under it the grid of my
// active posts (the day-after posts live 7 days). Everything that used to be the form is behind "Edit profile".
export function ProfileTabScreen() {
  const { t } = useTranslation('profile');
  const { profile, userId } = useSession();
  const topBar = useTopBar();
  const summary = useProfileSummary(userId);
  const grid = useProfileGrid(userId ?? '');
  const inset = useTabBarInset();
  if (!profile) return null;

  const { posts } = grid;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* Stories live in the Feed only (Miro, Dec 2026). */}
      <TopBar {...topBar} stories={undefined} />
      <PostGrid
        posts={posts.posts}
        photoUrls={grid.photoUrls}
        bottomInset={inset}
        header={<MyProfileHeader handle={profile.handle} summary={summary.data} />}
        empty={
          posts.isError || posts.isLoading ? (
            <EmptyState message={posts.isError ? t('posts.loadError') : ''} />
          ) : (
            <EmptyPostsInvite canPost={topBar.canPost} onPost={topBar.onPost} />
          )
        }
        onOpenPost={grid.openPost}
        onLongPressPost={grid.openActions}
        onLoadMore={posts.loadMore}
        refreshing={posts.isRefreshing}
        onRefresh={() => void Promise.all([posts.refresh(), summary.refetch()])}
      />
      <ProfileGridOverlays grid={grid} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.background } });
