import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PhotoViewer } from '@/components/app/PhotoViewer';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import { Toast } from '@/components/ui/Toast';
import { CommentsSheet } from '@/features/posts/components/CommentsSheet';
import { FeedPostItem } from '@/features/posts/components/FeedPostItem';
import { PostActionsSheet } from '@/features/posts/components/PostActionsSheet';
import { PostLikersSheet } from '@/features/posts/components/PostLikersSheet';
import { usePostListScreen } from '@/features/posts/useFeedScreen';
import { BackHeader } from '@/features/profile/components/BackHeader';
import { colors, spacing } from '@/theme/tokens';

import { useOpenVenueFeed, useVenuePosts } from '../hooks';

const param = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '');

// The posts of one venue that I may see, newest first: the public ones and those of the people I follow.
export function VenuePostsScreen() {
  const params = useLocalSearchParams<{ id: string; name?: string }>();
  const venueId = param(params.id);
  const { t: tFeed } = useTranslation('feed');
  const screen = usePostListScreen(useVenuePosts(venueId));
  useOpenVenueFeed(venueId);
  const { feed } = screen;
  const title = param(params.name) || feed.posts[0]?.venueName || '';
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      <Header venueId={venueId} title={title} />
      <FlatList
        data={feed.posts}
        keyExtractor={(post) => post.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<VenueEmpty loading={feed.isLoading} failed={feed.isError} />}
        refreshControl={
          <RefreshControl refreshing={feed.isRefreshing} onRefresh={() => void feed.refresh()} />
        }
        onEndReached={feed.loadMore}
        onEndReachedThreshold={0.6}
        renderItem={({ item }) => (
          <FeedPostItem
            post={item}
            photoUri={screen.photoUrls[item.id]}
            avatarUrls={screen.avatarUrls}
            onToggleLike={screen.toggleLike}
            onOpenComments={screen.openComments}
            onLongPress={screen.openActions}
            onOpenPhoto={screen.viewer.open}
            onOpenAuthor={screen.openAuthor}
            onOpenLikers={screen.openLikers}
          />
        )}
      />
      {screen.notice ? <Toast tone="success" message={tFeed(`actions.${screen.notice}`)} /> : null}
      <PhotoViewer
        photos={screen.viewer.photos}
        index={screen.viewer.index}
        onClose={screen.viewer.close}
        onEndReached={feed.loadMore}
      />
      <CommentsSheet postId={screen.commentsFor} onClose={() => screen.openComments(null)} />
      <PostLikersSheet post={screen.likersFor} onClose={() => screen.openLikers(null)} />
      <PostActionsSheet
        post={screen.actionsFor}
        onClose={() => screen.openActions(null)}
        onDone={screen.setNotice}
      />
    </SafeAreaView>
  );
}

function Header({ venueId, title }: { venueId: string; title: string }) {
  const { t } = useTranslation('friends');
  const router = useRouter();
  return (
    <View style={styles.header}>
      <View style={styles.title}>
        <BackHeader title={title} fallback="/friends" />
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => router.push({ pathname: '/venue/[id]', params: { id: venueId } })}
        style={styles.info}
      >
        <Text variant="body14" color="maybe">
          {t('venuePosts.info')}
        </Text>
      </Pressable>
    </View>
  );
}

function VenueEmpty({ loading, failed }: { loading: boolean; failed: boolean }) {
  const { t } = useTranslation('friends');
  if (loading) return null;
  if (failed) return <EmptyState message={t('venuePosts.loadError')} />;
  return (
    <Card tone="dashed" style={styles.empty}>
      <Text variant="body13" color="textSecondary">
        {t('venuePosts.empty')}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  title: { flex: 1 },
  info: { minHeight: 44, justifyContent: 'center', paddingHorizontal: spacing.sm },
  list: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.md + 2 },
  empty: { gap: spacing.xs },
});
