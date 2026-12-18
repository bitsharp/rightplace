import { useTranslation } from 'react-i18next';

import { PostCard } from '@/components/app/PostCard';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';

import { expiresInDays } from '../domain/expiry';
import { postLikeLine } from '../domain/likes';
import { postMetaText } from '../domain/postMeta';
import type { FeedPost } from '../domain/types';

type Props = {
  post: FeedPost;
  photoUri?: string;
  // Signed profile photos of the page's authors, by user id (one batch for the whole feed).
  avatarUrls?: Record<string, string>;
  onToggleLike: (post: FeedPost) => void;
  onOpenComments: (postId: string) => void;
  onLongPress: (post: FeedPost) => void;
  onOpenPhoto: (postId: string) => void;
  onOpenAuthor: (post: FeedPost) => void;
  onOpenLikers: (post: FeedPost) => void;
};

// Maps a server post to the presentational card. The photo shows a placeholder until its signed URL arrives.
export function FeedPostItem({
  post,
  photoUri,
  avatarUrls = {},
  onToggleLike,
  onOpenComments,
  onLongPress,
  onOpenPhoto,
  onOpenAuthor,
  onOpenLikers,
}: Props) {
  const { t } = useTranslation('feed');
  const now = new Date();
  const likeLine = postLikeLine(post);
  return (
    <PostCard
      handle={post.authorHandle}
      meta={postMetaText(t, post, now)}
      avatarPhoto={avatarPhotoFor(avatarUrls, post.authorId)}
      tone={post.isMine ? 'neutral' : 'going'}
      daysLeft={expiresInDays(post.expiresAt, now)}
      caption={post.caption ?? undefined}
      kind={post.hasPhoto ? 'photo' : 'text'}
      photoUri={photoUri}
      photoCacheKey={post.id}
      scene={post.id.charCodeAt(0)}
      likeCount={post.likeCount}
      liked={post.likedByMe}
      commentCount={post.commentCount}
      likeLine={likeLine ? t(likeLine.key, likeLine.params) : undefined}
      onOpenLikers={() => onOpenLikers(post)}
      onToggleLike={() => onToggleLike(post)}
      onOpenComments={() => onOpenComments(post.id)}
      onLongPress={() => onLongPress(post)}
      onOpenAuthor={() => onOpenAuthor(post)}
      onOpenPhoto={post.hasPhoto ? () => onOpenPhoto(post.id) : undefined}
    />
  );
}
