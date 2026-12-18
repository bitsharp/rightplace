import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar, type AvatarIntent, type AvatarPhoto } from '@/components/ui/Avatar';
import { LinkedText } from '@/components/ui/LinkedText';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { ProfileLink } from '@/components/ui/ProfileLink';
import { Text } from '@/components/ui/Text';
import { enlargeBy } from '@/components/ui/enlargeBy';
import { formatHandle } from '@/features/profile/domain/handle';
import { confirmFeedback } from '@/lib/haptics';
import { colors, radius, spacing } from '@/theme/tokens';

import { PhotoFrame } from './PhotoFrame';
import { TextPostPanel } from './TextPostPanel';

const TEXT_POST_MIN_HEIGHT = 140;

type Props = {
  handle: string;
  meta: string;
  tone: AvatarIntent;
  // Only when the server signed the author's photo for me (principle 1); otherwise the initial.
  avatarPhoto?: AvatarPhoto;
  daysLeft: number;
  likeCount: number;
  liked: boolean;
  commentCount: number;
  onToggleLike: () => void;
  onOpenComments: () => void;
  // "Piace a @x e altri N", already translated; tap or long press on it (or a long press on the heart) opens who liked.
  likeLine?: string;
  onOpenLikers?: () => void;
  // Tap on avatar or @handle opens the author's profile.
  onOpenAuthor?: () => void;
  // Tap on the photo opens it full screen (only for posts that have one).
  onOpenPhoto?: () => void;
  // Long press: report / block / delete (principle 7).
  onLongPress?: () => void;
  caption?: string;
  // 'text': a post without a photo shows its words in the photo's place (no blurred stand-in).
  kind?: 'photo' | 'text';
  photoUri?: string;
  photoCacheKey?: string;
  scene?: number;
};

export function PostCard({
  handle,
  meta,
  tone,
  avatarPhoto,
  daysLeft,
  caption,
  kind = 'photo',
  photoUri,
  photoCacheKey,
  scene,
  onLongPress,
  onOpenPhoto,
  onOpenAuthor,
  ...social
}: Props) {
  const { t } = useTranslation('ui');
  return (
    <Pressable testID="post-card" accessible={false} onLongPress={onLongPress} style={styles.card}>
      <View style={styles.header}>
        <AuthorLink handle={handle} onOpen={onOpenAuthor}>
          <Avatar
            intent={tone}
            size={36}
            initial={handle.replace(/^@/, '').charAt(0)}
            photo={avatarPhoto}
            {...enlargeBy(onOpenAuthor)}
          />
        </AuthorLink>
        <View style={styles.headerTexts}>
          <AuthorLink handle={handle} onOpen={onOpenAuthor}>
            <Text variant="body14Medium" numberOfLines={1} ellipsizeMode="tail">
              {formatHandle(handle)}
            </Text>
          </AuthorLink>
          <Text variant="body12" color="textSecondary" numberOfLines={1} ellipsizeMode="tail">
            {meta}
          </Text>
        </View>
        {/* Posts are deleted server-side after 7 days (CLAUDE.md principle 5). */}
        <MonoLabel>{t('post.expires', { count: daysLeft })}</MonoLabel>
      </View>
      {kind === 'text' ? (
        <TextPostPanel text={caption ?? ''} minHeight={TEXT_POST_MIN_HEIGHT} />
      ) : (
        <PostPhoto
          uri={photoUri}
          scene={scene}
          caption={caption}
          cacheKey={photoCacheKey}
          onOpen={onOpenPhoto}
        />
      )}
      {/* Like Instagram: actions, then who liked, then the caption. */}
      <View style={styles.footer}>
        <PostSocialActions {...social} />
        {caption && kind === 'photo' ? (
          <LinkedText testID="post-caption" text={caption} variant="body14" />
        ) : null}
      </View>
    </Pressable>
  );
}

type AuthorLinkProps = { handle: string; onOpen?: () => void; children: ReactNode };

function AuthorLink({ handle, onOpen, children }: AuthorLinkProps) {
  if (!onOpen) return <>{children}</>;
  return (
    <ProfileLink handle={handle} onPress={onOpen}>
      {children}
    </ProfileLink>
  );
}

type PostPhotoProps = {
  uri?: string;
  scene?: number;
  caption?: string;
  cacheKey?: string;
  onOpen?: () => void;
};

function PostPhoto({ uri, scene, caption, cacheKey, onOpen }: PostPhotoProps) {
  const { t } = useTranslation('ui');
  const frame = (
    <PhotoFrame
      height={210}
      uri={uri}
      scene={scene}
      accessibilityLabel={caption}
      cacheKey={cacheKey}
    />
  );
  if (!onOpen) return frame;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('photoViewer.open')}
      onPress={onOpen}
    >
      {frame}
    </Pressable>
  );
}

// Like and comments: shared by the feed card and the stories viewer.
export function PostSocialActions({
  likeCount,
  liked,
  commentCount,
  onToggleLike,
  onOpenComments,
  likeLine,
  onOpenLikers,
}: Pick<
  Props,
  | 'likeCount'
  | 'liked'
  | 'commentCount'
  | 'onToggleLike'
  | 'onOpenComments'
  | 'likeLine'
  | 'onOpenLikers'
>) {
  return (
    <View style={styles.social}>
      <SocialButtons
        likeCount={likeCount}
        liked={liked}
        commentCount={commentCount}
        onToggleLike={onToggleLike}
        onOpenComments={onOpenComments}
        onOpenLikers={onOpenLikers}
      />
      {likeLine && likeCount > 0 ? <LikeLine label={likeLine} onOpen={onOpenLikers} /> : null}
    </View>
  );
}

function LikeLine({ label, onOpen }: { label: string; onOpen?: () => void }) {
  return (
    <Pressable
      testID="post-like-line"
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      onPress={onOpen}
      onLongPress={onOpen}
      disabled={!onOpen}
    >
      <Text variant="body14Medium" numberOfLines={1} ellipsizeMode="tail">
        {label}
      </Text>
    </Pressable>
  );
}

function SocialButtons({
  likeCount,
  liked,
  commentCount,
  onToggleLike,
  onOpenComments,
  onOpenLikers,
}: Pick<
  Props,
  'likeCount' | 'liked' | 'commentCount' | 'onToggleLike' | 'onOpenComments' | 'onOpenLikers'
>) {
  const { t } = useTranslation('ui');
  const toggle = () => {
    confirmFeedback();
    onToggleLike();
  };
  return (
    <View style={styles.actions}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('post.like')}
        accessibilityState={{ selected: liked }}
        hitSlop={12}
        onPress={toggle}
        onLongPress={onOpenLikers}
        style={styles.action}
      >
        <Icon name="heart" color={liked ? 'going' : 'textSecondary'} filled={liked} />
        <Text variant="body14Medium" color={liked ? 'going' : 'textSecondary'}>
          {String(likeCount)}
        </Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('post.comments')}
        hitSlop={12}
        onPress={onOpenComments}
        style={styles.action}
      >
        <Icon name="chat" color="textSecondary" />
        <Text variant="body14" color="textSecondary">
          {String(commentCount)}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.cardLarge,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md + 2,
  },
  headerTexts: { flex: 1, minWidth: 0, gap: 2 },
  footer: {
    paddingHorizontal: spacing.md + 2,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.md,
    gap: spacing.sm + 2,
  },
  social: { gap: spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 24 },
});
