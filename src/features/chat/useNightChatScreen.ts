import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { usePhotoViewerState } from '@/components/app/usePhotoViewerState';
import { useAuthStore } from '@/features/auth/store/authStore';
import { useFollowing } from '@/features/friends/hooks';
import { useMarkRoomRead } from '@/features/notifications/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { useOptimisticDelete } from '@/lib/messages/useOptimisticDelete';
import { usePhotoFlow } from '@/lib/photos/usePhotoFlow';
import { useVideoPick } from '@/lib/videos/useVideoPick';

import { chatExpiryHours } from './domain/ttl';
import { mentionableHandles } from './domain/mentions';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';

import { deleteChatMessage } from './api';
import type { ChatMessage } from './domain/messages';
import { replyTargetOf, type ReplyTarget } from './domain/replyQuote';
import {
  usePhotoUrls,
  useMyChatRooms,
  useRoomMembers,
  useRoomMessages,
  useSendMessage,
} from './hooks';
import { roomMessagesKey } from './keys';
import { useToggleMessageLike } from './likeHooks';
import { useFollowByHandle } from './useFollowByHandle';
import { useRoomRealtime } from './useRoomRealtime';

// Who I am (id and handle) and the people I follow, in the shape the chat hooks need.
function useChatPeople() {
  const userId = useAuthStore((state) => state.session?.userId ?? '');
  const myHandle = useMyProfile(userId).data?.handle ?? '';
  const following = useFollowing().data ?? [];
  const people = following.map(({ userId: id, handle }) => ({ userId: id, handle }));
  return { me: { userId, handle: myHandle }, people };
}

export function useNightChatScreen(roomId: string) {
  const { t } = useTranslation('chat');
  const router = useRouter();
  const { me, people } = useChatPeople();
  const room = useMyChatRooms().data?.find((candidate) => candidate.roomId === roomId) ?? null;

  const loaded = useRoomMessages(roomId);
  const members = useRoomMembers(roomId);
  useRoomRealtime(roomId, me);
  // No visibility filter here: the rule lives in SQL (private.can_see_chat_author_for) and the RPC and Realtime
  // only deliver what this user may see.
  const messages = loaded.messages;
  // newest first: reading is up to date while the room is open, also for messages arriving live
  useMarkRoomRead(roomId, messages[0]?.createdAt ?? null);
  const sender = useSendMessage(roomId, me);
  const photoFlow = usePhotoFlow((cleanUri) => sender.send({ cleanUri }));
  const videoPick = useVideoPick((video) => sender.send({ video }));
  // One request for the authors in the room (not me): only the photos the server lets me see come back.
  const avatarUrls = useAvatarUrls(
    messages.filter((message) => !message.isMine).map((message) => message.userId),
  );
  const photos = messages.filter((m) => m.kind === 'photo' && !m.pending && !m.failed);
  const photoUrls = usePhotoUrls(
    roomId,
    photos.map((m) => m.id),
  );
  const [selected, setSelected] = useState<ChatMessage | null>(null);
  const [likersOf, setLikersOf] = useState<ChatMessage | null>(null);
  // The message the next text will answer; sending (or the ✕) drops it.
  const [replyingTo, setReplyingTo] = useState<ReplyTarget | null>(null);
  const likes = useToggleMessageLike(roomId);
  const remove = useOptimisticDelete<ChatMessage>(roomMessagesKey(roomId), deleteChatMessage);
  const follow = useFollowByHandle();
  // Same photos, same order as the "FOTO DELLA SERATA" strip.
  const viewer = usePhotoViewerState(
    photos.map((m) => ({ id: m.id, uri: photoUrls[m.id], cacheKey: m.id })),
  );

  return {
    title: room ? t('venueTitle', { venue: room.eventName ?? room.venueName }) : t('nightTitle'),
    messages,
    photos: photos.map((m) => ({ id: m.id, handle: m.handle, uri: photoUrls[m.id] })),
    photoUrls,
    avatarUrls,
    loadFailed: loaded.isError,
    hasMore: loaded.hasMore,
    loadOlder: loaded.loadOlder,
    followingHandles: people.map((p) => p.handle),
    mentionableHandles: mentionableHandles(
      (members.data ?? []).map((member) => member.handle),
      me.handle,
    ),
    myHandle: me.handle,
    expiryHours: room ? chatExpiryHours(room.expiresAt, new Date()) : null,
    send: (text: string) => {
      sender.send({ text, replyTo: replyingTo ?? undefined });
      setReplyingTo(null);
    },
    replyingTo,
    startReply: (message: ChatMessage) => setReplyingTo(replyTargetOf(message)),
    cancelReply: () => setReplyingTo(null),
    retry: sender.retry,
    photoFlow,
    pickVideo: videoPick.pick,
    videoNotice: videoPick.notice,
    viewer,
    selected,
    select: setSelected,
    likersOf,
    openLikers: setLikersOf,
    // The server decides who may like what; a refusal puts the heart back and `onFailed` tells the person.
    toggleLike: (message: ChatMessage, onFailed: () => void) =>
      likes.mutate(
        { messageId: message.id, liked: !(message.likedByMe ?? false) },
        { onError: onFailed },
      ),
    // Mine only (the server checks): gone from the list at once, back with `onFailed` if refused.
    deleteMessage: (message: ChatMessage, onFailed: () => void) =>
      remove.mutate(message.id, { onError: onFailed }),
    requestedHandles: follow.requested,
    follow: follow.follow,
    goBack: () => (router.canGoBack() ? router.back() : router.replace('/chat')),
  };
}
