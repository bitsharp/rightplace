import { StyleSheet, View } from 'react-native';

import { FriendRow } from '@/components/app/FriendRow';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { spacing } from '@/theme/tokens';

import type { Liker } from '../likers';
import { useFollowActions } from '../useFollowActions';
import { usePersonMeta } from '../usePersonMeta';

type Props = {
  likers: Liker[];
  // Signed profile photos by user id: only the ones the server lets me see; the rest keep the initial.
  avatarUrls: Record<string, string>;
  onOpenProfile: (liker: Liker) => void;
};

// "Piace a" like Instagram: each person with the follow button, so I can follow whoever liked (Dec 2026).
// Following is still a request the other person has to accept (principle 6). No button on my own row, nor when the
// server did not send my follow state.
export function LikerFollowRows({ likers, avatarUrls, onOpenProfile }: Props) {
  const actions = useFollowActions();
  const meta = usePersonMeta();
  return (
    <View style={styles.list}>
      {likers.map((liker) => (
        <FriendRow
          key={liker.userId}
          handle={liker.handle}
          meta={
            liker.ageBand && liker.gender
              ? meta({ ageBand: liker.ageBand, gender: liker.gender })
              : ''
          }
          followState={liker.followState ?? 'none'}
          followsMe={liker.followsMe}
          onAction={
            liker.isMe || liker.followState === null
              ? undefined
              : (action) => actions.run(liker.userId, action)
          }
          onPress={() => onOpenProfile(liker)}
          avatarPhoto={avatarPhotoFor(avatarUrls, liker.userId)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ list: { gap: spacing.sm } });
