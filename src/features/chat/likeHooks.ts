import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { confirmFeedback } from '@/lib/haptics';

import { fetchChatMessageLikers, setChatMessageLike, type MessageLikeResult } from './api';
import { applyMessageLike } from './domain/messageLikes';
import type { ChatMessage } from './domain/messages';
import { chatMessageLikersKey, roomMessagesKey } from './keys';

// Principle 5: nothing of a chat is ever written to the on-disk query cache.
const PRIVATE = { persist: false } as const;

type Variables = { messageId: string; liked: boolean };

// Optimistic heart on a message; the server counter then replaces the guess (and the room is re-read for the liker
// avatar). A failure puts the message back as it was.
export function useToggleMessageLike(roomId: string) {
  const queryClient = useQueryClient();
  const key = roomMessagesKey(roomId);
  const patch = (messageId: string, change: (message: ChatMessage) => ChatMessage) =>
    queryClient.setQueryData<ChatMessage[]>(key, (list) =>
      list?.map((message) => (message.id === messageId ? change(message) : message)),
    );
  return useMutation<MessageLikeResult, Error, Variables, { previous: ChatMessage[] | undefined }>({
    mutationFn: ({ messageId, liked }) => setChatMessageLike(messageId, liked),
    onMutate: async ({ messageId, liked }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<ChatMessage[]>(key);
      patch(messageId, (message) => applyMessageLike(message, liked));
      if (liked) confirmFeedback();
      return { previous };
    },
    onSuccess: (result, { messageId }) => {
      patch(messageId, (message) => ({ ...message, ...result }));
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onError: (_error, _variables, context) => queryClient.setQueryData(key, context?.previous),
  });
}

// Who liked a message: only people I may see in that room (the server decides).
export function useChatMessageLikers(messageId: string | null) {
  return useQuery({
    queryKey: chatMessageLikersKey(messageId ?? ''),
    queryFn: () => fetchChatMessageLikers(messageId ?? ''),
    enabled: messageId !== null,
    meta: PRIVATE,
  });
}
