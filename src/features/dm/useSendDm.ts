import { useMutation, useQueryClient } from '@tanstack/react-query';

import { quoteOfTarget, type ReplyTarget } from '@/features/chat/domain/replyQuote';
import { selectionFeedback } from '@/lib/haptics';

import { dmErrorOf, sendDm, type DmError } from './api';
import { appendDm, type DmMessage } from './domain/messages';
import { DM_THREADS_KEY, dmMessagesKey } from './keys';

type Variables = { text: string; replyTo?: ReplyTarget };
type SendOptions = { replyTo?: ReplyTarget; onSuccess?: () => void };

// Text only: the bubble appears once the server confirmed it, so what is on screen is always what was stored
// (a closed friendship answers NOT_LINKED and the composer says so, instead of showing a message nobody gets).
export function useSendDm(threadId: string, meId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: ({ text, replyTo }: Variables) => sendDm(threadId, text, replyTo?.id),
    onSuccess: (saved, { text, replyTo }) => {
      selectionFeedback();
      const message: DmMessage = {
        id: saved.id,
        senderId: meId,
        isMine: true,
        text,
        createdAt: saved.createdAt,
        replyTo: replyTo ? quoteOfTarget(replyTo) : undefined,
      };
      queryClient.setQueryData<DmMessage[]>(dmMessagesKey(threadId), (list) =>
        appendDm(list ?? [], message),
      );
      void queryClient.invalidateQueries({ queryKey: DM_THREADS_KEY });
    },
  });
  const error: DmError | null = mutation.isError ? dmErrorOf(mutation.error) : null;
  return {
    send: (text: string, options?: SendOptions) =>
      mutation.mutate({ text, replyTo: options?.replyTo }, { onSuccess: options?.onSuccess }),
    isSending: mutation.isPending,
    error,
    reset: mutation.reset,
  };
}
