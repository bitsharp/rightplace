import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { MessageList } from './components/MessageList';
import { useRoomMessages } from './hooks';
import { useToggleMessageLike } from './likeHooks';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

const rpcCalls = (name: string) =>
  fakeSupabase.rpc.mock.calls.filter(([called]) => called === name);

// The real hooks over the fake server: what a person does in the chat, end to end.
function Room() {
  const { messages } = useRoomMessages('r1');
  const toggle = useToggleMessageLike('r1');
  return (
    <MessageList
      messages={messages}
      photoUrls={{}}
      avatarUrls={{}}
      hasMore={false}
      onLoadOlder={jest.fn()}
      onRetry={jest.fn()}
      onLongPress={jest.fn()}
      onOpenPhoto={jest.fn()}
      onOpenLikers={jest.fn()}
      onToggleLike={(message) =>
        toggle.mutate({ messageId: message.id, liked: !(message.likedByMe ?? false) })
      }
    />
  );
}

describe('like in chat: dalla foto al conteggio', () => {
  beforeEach(() => jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick'] }));
  afterEach(() => jest.useRealTimers());

  it('il doppio tocco su una foto la mette tra i like e sotto compare "1 like"', async () => {
    const photo = {
      message_id: 'm1',
      user_id: 'u2',
      handle: 'volpe.viola',
      kind: 'photo',
      text: null,
      created_at: '2026-12-04T22:00:00Z',
      is_mine: false,
    };
    setFakeRpc({
      // what the server says before and after the like
      get_room_messages: () =>
        rpcCalls('set_chat_message_like').length === 0
          ? [photo]
          : [
              {
                ...photo,
                like_count: 1,
                liked_by_me: true,
                top_liker: { user_id: 'me', handle: 'lince.rosso' },
              },
            ],
      set_chat_message_like: [{ like_count: 1, liked_by_me: true }],
    });
    const { Wrapper } = createQueryWrapper();
    await render(<Room />, { wrapper: Wrapper });
    const target = await screen.findByLabelText('ui:photoViewer.open');
    await fireEvent.press(target);
    await fireEvent.press(target);
    await waitFor(() => expect(rpcCalls('set_chat_message_like')).toHaveLength(1));
    expect(rpcCalls('set_chat_message_like')[0]?.[1]).toEqual({
      p_message_id: 'm1',
      p_liked: true,
    });
    expect(await screen.findByText('chat:likes({"count":1})')).toBeOnTheScreen();
  });
});
