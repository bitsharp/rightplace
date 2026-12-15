import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { FollowAction } from '@/components/app/FriendRow';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { useOpenProfile } from '@/features/profile/useOpenProfile';

import type { FollowRequest } from '../api';
import type { FollowStatus } from '../domain/followButton';
import { useAcceptFollow, useDeclineFollow, useFollowers, useFollowRequests } from '../hooks';
import { useFollowActions } from '../useFollowActions';
import { listStyles } from './listStyles';
import { PersonRow } from './PersonRow';
import { RequestRow } from './RequestRow';

// People accepted on this visit stay in the list with "Follow back", like Instagram: testers could not
// follow back right after accepting (Miro board, Dec 2026). Nothing is stored: it lasts while the tab is mounted.
function useAcceptedHere() {
  const accept = useAcceptFollow();
  const [accepted, setAccepted] = useState<FollowRequest[]>([]);
  const [chosen, setChosen] = useState<Record<string, FollowStatus>>({});
  const follow = useFollowActions();
  const onAccept = (request: FollowRequest) => {
    setAccepted((current) => [request, ...current.filter((r) => r.userId !== request.userId)]);
    accept.mutate(request.userId);
  };
  const onAction = (userId: string, action: FollowAction) => {
    const next: FollowStatus = action === 'request' ? 'pending' : 'none';
    setChosen((current) => ({ ...current, [userId]: next }));
    follow.run(userId, action);
  };
  return { accepted, chosen, onAccept, onAction };
}

export function RequestsSection() {
  const { t } = useTranslation('friends');
  const requests = useFollowRequests();
  const followers = useFollowers();
  const decline = useDeclineFollow();
  const openProfile = useOpenProfile();
  const here = useAcceptedHere();
  const pending = requests.data ?? [];
  const accepted = here.accepted.filter((a) => !pending.some((r) => r.userId === a.userId));
  if (pending.length === 0 && accepted.length === 0) return null;
  const iFollow = (userId: string) =>
    followers.data?.some((person) => person.userId === userId && person.iFollow) ?? false;
  const open = (handle: string) => openProfile({ handle, isMine: false });
  return (
    <View style={listStyles.section}>
      <MonoLabel tone="going" size="medium">
        {t('requests.title')}
      </MonoLabel>
      <View style={listStyles.list}>
        {pending.map((request) => (
          <RequestRow
            key={request.userId}
            request={request}
            onAccept={() => here.onAccept(request)}
            onDecline={(userId) => decline.mutate(userId)}
            onOpenProfile={open}
          />
        ))}
        {accepted.map((person) => (
          <PersonRow
            key={person.userId}
            person={person}
            followsMe
            followState={
              here.chosen[person.userId] ?? (iFollow(person.userId) ? 'accepted' : 'none')
            }
            note={t('requests.accepted')}
            onAction={here.onAction}
            onPress={() => open(person.handle)}
          />
        ))}
      </View>
    </View>
  );
}
