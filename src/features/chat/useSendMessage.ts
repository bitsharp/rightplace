import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';

import { selectionFeedback } from '@/lib/haptics';
import { uploadPhoto } from '@/lib/photos/photos';
import { uploadVideo, type PickedVideo } from '@/lib/videos/videos';

import { sendChatMessage } from './api';
import {
  appendMessage,
  confirmSent,
  markFailed,
  removeMessage,
  type ChatMessage,
} from './domain/messages';
import { roomMessagesKey } from './keys';
import { quoteOfTarget, type ReplyTarget } from './domain/replyQuote';
import type { RealtimePerson } from './realtime';

// `cleanUri` is the output of preparePhoto (EXIF-free JPEG, <= 1280 px), never the original picture.
// A video is cleaned of its location by uploadVideo and travels as a media message like a photo (kind 'photo').
export type SendInput =
  { text: string; replyTo?: ReplyTarget } | { cleanUri: string } | { video: PickedVideo };
type Variables = { tempId: string; input: SendInput };

function temporaryMessage({ tempId, input }: Variables, me: RealtimePerson): ChatMessage {
  return {
    id: tempId,
    userId: me.userId,
    handle: me.handle,
    kind: 'text' in input ? 'text' : 'photo',
    text: 'text' in input ? input.text : null,
    createdAt: new Date().toISOString(),
    isMine: true,
    pending: true,
    replyTo: 'replyTo' in input && input.replyTo ? quoteOfTarget(input.replyTo) : null,
  };
}

// Optimistic send: the bubble appears at once as "sending", becomes the saved message on success,
// and stays visible as "not sent" (with retry) on failure.
export function useSendMessage(roomId: string, me: RealtimePerson) {
  const queryClient = useQueryClient();
  const key = roomMessagesKey(roomId);
  const counter = useRef(0);
  const inputs = useRef(new Map<string, SendInput>());
  const update = (change: (list: ChatMessage[]) => ChatMessage[]) =>
    queryClient.setQueryData<ChatMessage[]>(key, (list) => change(list ?? []));

  const mutation = useMutation({
    mutationFn: async ({ input }: Variables) => {
      if ('text' in input)
        return sendChatMessage(roomId, { text: input.text, replyTo: input.replyTo?.id });
      const photoPath =
        'video' in input
          ? await uploadVideo('chat-photos', me.userId, input.video)
          : await uploadPhoto('chat-photos', me.userId, input.cleanUri);
      return sendChatMessage(roomId, { photoPath });
    },
    onMutate: async (variables) => {
      selectionFeedback();
      await queryClient.cancelQueries({ queryKey: key });
      update((list) => appendMessage(list, temporaryMessage(variables, me)));
    },
    onSuccess: (saved, { tempId }) => {
      inputs.current.delete(tempId);
      update((list) => confirmSent(list, tempId, saved));
    },
    onError: (_error, { tempId }) => update((list) => markFailed(list, tempId)),
  });

  const send = (input: SendInput) => {
    counter.current += 1;
    const tempId = `tmp-${counter.current}`;
    inputs.current.set(tempId, input);
    mutation.mutate({ tempId, input });
  };

  const retry = (failedId: string) => {
    const input = inputs.current.get(failedId);
    if (!input) return;
    inputs.current.delete(failedId);
    update((list) => removeMessage(list, failedId));
    send(input);
  };

  return { send, retry, isSending: mutation.isPending };
}
