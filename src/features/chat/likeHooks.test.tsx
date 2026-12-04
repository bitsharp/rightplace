import { act, renderHook, waitFor } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { ChatMessage } from './domain/messages';
import { useChatMessageLikers, useToggleMessageLike } from './likeHooks';
import { roomMessagesKey } from './keys';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

const message = (id: string, overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  userId: 'u2',
  handle: 'volpe.viola',
  kind: 'text',
  text: id,
  createdAt: '2026-12-04T22:00:00Z',
  isMine: false,
  likeCount: 1,
  likedByMe: false,
  topLiker: null,
  ...overrides,
});

const cached = (client: ReturnType<typeof createQueryWrapper>['client']) =>
  client.getQueryData<ChatMessage[]>(roomMessagesKey('r1')) ?? [];

describe('useToggleMessageLike', () => {
  it('il cuore cambia subito e poi vale il contatore del server', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    fakeSupabase.rpc.mockImplementation(async (name: string) => {
      if (name !== 'set_chat_message_like') return { data: [], error: null };
      await gate;
      return { data: [{ like_count: 4, liked_by_me: true }], error: null };
    });
    const { Wrapper, client } = createQueryWrapper();
    client.setQueryData<ChatMessage[]>(roomMessagesKey('r1'), [message('m1')]);
    const { result } = await renderHook(() => useToggleMessageLike('r1'), { wrapper: Wrapper });
    await act(async () => {
      result.current.mutate({ messageId: 'm1', liked: true });
    });
    await waitFor(() => expect(cached(client)[0]).toMatchObject({ likedByMe: true, likeCount: 2 }));
    await act(async () => release());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cached(client)[0]).toMatchObject({ likedByMe: true, likeCount: 4 });
  });

  it('se il server rifiuta il like il cuore torna com’era', async () => {
    setFakeRpc({});
    fakeSupabase.rpc.mockImplementation(async (name: string) =>
      name === 'set_chat_message_like'
        ? { data: null, error: { message: 'MESSAGE_NOT_FOUND' } }
        : { data: [], error: null },
    );
    const { Wrapper, client } = createQueryWrapper();
    client.setQueryData<ChatMessage[]>(roomMessagesKey('r1'), [message('m1')]);
    const { result } = await renderHook(() => useToggleMessageLike('r1'), { wrapper: Wrapper });
    await act(async () => {
      result.current.mutate({ messageId: 'm1', liked: true });
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(cached(client)[0]).toMatchObject({ likedByMe: false, likeCount: 1 });
  });

  it('a like riuscito ricarica i messaggi (il liker da mostrare lo sceglie il server)', async () => {
    setFakeRpc({
      set_chat_message_like: [{ like_count: 2, liked_by_me: true }],
      get_room_messages: [],
    });
    const { Wrapper, client } = createQueryWrapper();
    client.setQueryData<ChatMessage[]>(roomMessagesKey('r1'), [message('m1')]);
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const { result } = await renderHook(() => useToggleMessageLike('r1'), { wrapper: Wrapper });
    await act(async () => result.current.mutateAsync({ messageId: 'm1', liked: true }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: roomMessagesKey('r1') });
  });
});

describe('useChatMessageLikers', () => {
  it('non chiede nulla senza messaggio scelto e non salva su disco', async () => {
    setFakeRpc({
      get_chat_message_likers: [
        { user_id: 'u3', handle: 'orso.verde', created_at: '2026-12-04T22:30:00Z' },
      ],
    });
    const { Wrapper, client } = createQueryWrapper();
    const idle = await renderHook(() => useChatMessageLikers(null), { wrapper: Wrapper });
    expect(idle.result.current.fetchStatus).toBe('idle');
    const { result } = await renderHook(() => useChatMessageLikers('m1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data?.[0]?.handle).toBe('orso.verde'));
    expect(client.getQueryCache().find({ queryKey: ['chatMessageLikers', 'm1'] })?.meta).toEqual({
      persist: false,
    });
  });
});
