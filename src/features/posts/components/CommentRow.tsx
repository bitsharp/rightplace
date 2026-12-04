import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { LikeSummary } from '@/components/app/LikeSummary';
import { Avatar } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { LinkedText } from '@/components/ui/LinkedText';
import { ProfileLink } from '@/components/ui/ProfileLink';
import { Text } from '@/components/ui/Text';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { formatHandle } from '@/features/profile/domain/handle';
import { useDoubleTap } from '@/lib/useDoubleTap';
import { colors, radius, spacing } from '@/theme/tokens';

import { describeCommentAge } from '../domain/commentAge';
import { likeLine } from '../domain/commentLikes';
import type { PostComment } from '../domain/types';

type Props = {
  comment: PostComment;
  isReply: boolean;
  highlighted: boolean;
  // Signed profile photos by user id (authors and likers): only the ones I may see.
  avatars: Record<string, string>;
  onToggleLike: (comment: PostComment) => void;
  onReply: (comment: PostComment) => void;
  onSelect: (comment: PostComment) => void;
  onOpenAuthor: (comment: PostComment) => void;
  onOpenLikers: (comment: PostComment) => void;
};

// One comment or reply: avatar, @handle and text, then "13 h · Rispondi" and the likers line; the heart is on the right.
export function CommentRow({
  comment,
  isReply,
  highlighted,
  avatars,
  onToggleLike,
  onReply,
  onSelect,
  onOpenAuthor,
  onOpenLikers,
}: Props) {
  const { t } = useTranslation('feed');
  // A double tap only ever likes: it never takes a like back by accident.
  const onPress = useDoubleTap(() => {
    if (!comment.likedByMe) onToggleLike(comment);
  });
  const age = describeCommentAge(comment.createdAt, new Date());
  const line = likeLine(comment.likeCount);
  return (
    <Pressable
      testID={highlighted ? 'comment-highlighted' : `comment-${comment.id}`}
      accessibilityHint={t('comments.hint')}
      onPress={onPress}
      onLongPress={() => onSelect(comment)}
      style={[styles.comment, highlighted && styles.highlighted]}
    >
      <ProfileLink handle={comment.handle} onPress={() => onOpenAuthor(comment)}>
        <Avatar
          intent={comment.isMine ? 'neutral' : 'going'}
          size={isReply ? 24 : 28}
          initial={comment.handle.replace(/^@/, '').charAt(0)}
          photo={avatarPhotoFor(avatars, comment.userId)}
          enlarge="longPress"
          onPress={() => onOpenAuthor(comment)}
        />
      </ProfileLink>
      <View style={styles.body}>
        <ProfileLink handle={comment.handle} onPress={() => onOpenAuthor(comment)}>
          <Text variant="body13Medium" color="textSecondary">
            {formatHandle(comment.handle)}
          </Text>
        </ProfileLink>
        {/* Inside this Modal the link sheet would be a second Modal: long press opens the comment actions. */}
        <LinkedText
          testID="comment-text"
          text={comment.text}
          variant="body14"
          onLinkLongPress={() => onSelect(comment)}
        />
        <View style={styles.meta}>
          <Text variant="body12" color="textSecondary">
            {t(age.key, age.params)}
          </Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={spacing.sm}
            onPress={() => onReply(comment)}
          >
            <Text variant="body13Medium" color="textSecondary">
              {t('comments.reply')}
            </Text>
          </Pressable>
        </View>
        {line && comment.topLiker ? (
          <LikeSummary
            label={t(line.key, line.params)}
            accessibilityLabel={t('comments.likesOpen')}
            topLiker={comment.topLiker}
            photo={avatarPhotoFor(avatars, comment.topLiker.userId)}
            onPress={() => onOpenLikers(comment)}
          />
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(comment.likedByMe ? 'comments.unlike' : 'comments.like')}
        accessibilityState={{ selected: comment.likedByMe }}
        hitSlop={spacing.sm}
        onPress={() => onToggleLike(comment)}
        style={styles.heart}
      >
        <Icon
          name="heart"
          size={18}
          color={comment.likedByMe ? 'going' : 'textSecondary'}
          filled={comment.likedByMe}
        />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  comment: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2 },
  highlighted: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    padding: spacing.sm,
  },
  body: { flex: 1, minWidth: 0, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  heart: { minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' },
});
