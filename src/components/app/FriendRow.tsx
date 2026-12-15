import { useTranslation } from 'react-i18next';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { Text } from '@/components/ui/Text';
import { avatarIntent } from '@/features/friends/domain/avatarColor';
import {
  followButtonState,
  type FollowButtonState,
  type FollowStatus,
} from '@/features/friends/domain/followButton';
import { enlargeBy } from '@/components/ui/enlargeBy';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, heights, spacing } from '@/theme/tokens';

import { rowStyles } from './VenueRow';

// Follow with acceptance (CLAUDE.md principle 6): "pending" unlocks nothing until accepted.
export type FollowAction = FollowButtonState['action'];

type Props = {
  handle: string;
  meta: string;
  followState: FollowStatus;
  followsMe?: boolean;
  // Absent = no follow button (my own row in someone else's list).
  onAction?: (action: FollowAction) => void;
  onLongPress?: () => void;
  // Opens the person's profile.
  onPress?: () => void;
  venueLine?: string;
  // Only for people whose photo the server signed for me (accepted follows).
  avatarPhoto?: AvatarPhoto;
};

export function FriendRow({
  handle,
  meta,
  followState,
  followsMe = false,
  onAction,
  onLongPress,
  onPress,
  venueLine,
  avatarPhoto,
}: Props) {
  const publicHandle = formatHandle(handle);
  const button = followButtonState(followState, followsMe);
  return (
    <Pressable
      testID="friend-row"
      accessible={false}
      onPress={onPress}
      onLongPress={onLongPress}
      style={rowStyles.row}
    >
      <Avatar
        intent={avatarIntent(handle)}
        initial={publicHandle.charAt(1)}
        photo={avatarPhoto}
        {...enlargeBy(onPress)}
      />
      <View style={rowStyles.texts}>
        <Text variant="body15Strong" numberOfLines={1} ellipsizeMode="tail">
          {publicHandle}
        </Text>
        <Text variant="body12" color="textSecondary" numberOfLines={1} ellipsizeMode="tail">
          {meta}
        </Text>
        {/* Defence in depth: the server already withholds the venue until the follow is accepted. */}
        {venueLine && followState === 'accepted' ? (
          <Text variant="label11" color="maybe" numberOfLines={1} ellipsizeMode="tail">
            {venueLine}
          </Text>
        ) : null}
      </View>
      {onAction ? (
        <FollowButton publicHandle={publicHandle} button={button} onAction={onAction} />
      ) : null}
    </Pressable>
  );
}

type FollowButtonProps = {
  publicHandle: string;
  button: FollowButtonState;
  onAction: (action: FollowAction) => void;
  layout?: 'inline' | 'fill';
};

type FollowStateButtonProps = {
  handle: string;
  followState: FollowStatus;
  followsMe?: boolean;
  onAction: (action: FollowAction) => void;
  // 'fill' stretches the button to the space its parent gives it (two buttons side by side).
  layout?: 'inline' | 'fill';
};

// The three-state follow button on its own (public profile): request, withdraw, or stop following.
export function FollowStateButton({
  handle,
  followState,
  followsMe = false,
  onAction,
  layout = 'inline',
}: FollowStateButtonProps) {
  return (
    <FollowButton
      publicHandle={formatHandle(handle)}
      button={followButtonState(followState, followsMe)}
      onAction={onAction}
      layout={layout}
    />
  );
}

function useConfirmUnfollow(publicHandle: string, confirm: () => void) {
  const { t } = useTranslation('ui');
  return () =>
    Alert.alert(t('follow.unfollowTitle', { handle: publicHandle }), t('follow.unfollowBody'), [
      { text: t('follow.cancel'), style: 'cancel' },
      { text: t('follow.unfollowConfirm'), style: 'destructive', onPress: confirm },
    ]);
}

function FollowButton({ publicHandle, button, onAction, layout = 'inline' }: FollowButtonProps) {
  const { t } = useTranslation('ui');
  const isCallToAction = button.action === 'request';
  const confirmUnfollow = useConfirmUnfollow(publicHandle, () => onAction('unfollow'));
  const press = () => (button.action === 'unfollow' ? confirmUnfollow() : onAction(button.action));
  return (
    <View style={[styles.actions, layout === 'fill' && styles.fill]}>
      {button.showFollowsYou ? (
        <Text variant="label10" color="textSecondary">
          {t('follow.followsYou')}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t(button.a11yKey, { handle: publicHandle })}
        accessibilityState={{ selected: button.action === 'unfollow' }}
        hitSlop={4}
        onPress={press}
        style={[
          styles.button,
          isCallToAction ? styles.cta : styles.outline,
          layout === 'fill' && styles.fillButton,
        ]}
      >
        <Text
          variant={isCallToAction ? 'body13Medium' : 'body13'}
          color={isCallToAction ? 'onAccent' : 'textSecondary'}
          numberOfLines={1}
        >
          {t(button.labelKey)}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { alignItems: 'flex-end', gap: spacing.xs, flexShrink: 0 },
  fill: { flex: 1, minWidth: 0, alignItems: 'stretch' },
  fillButton: {
    height: heights.buttonMedium,
    borderRadius: heights.buttonMedium / 2,
    alignItems: 'center',
  },
  button: {
    height: 36,
    paddingHorizontal: spacing.md + 2,
    borderRadius: 18,
    justifyContent: 'center',
  },
  cta: { backgroundColor: colors.primary },
  outline: { borderWidth: 1, borderColor: colors.border },
});
