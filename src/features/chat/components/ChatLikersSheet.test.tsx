import { fireEvent, render, screen } from '@testing-library/react-native';

import { setFakeRpc, fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { ChatMessage } from '../domain/messages';
import { ChatLikersSheet } from './ChatLikersSheet';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const message: ChatMessage = {
  id: 'm1',
  userId: 'u2',
  handle: 'volpe.viola',
  kind: 'text',
  text: 'ciao',
  createdAt: '2026-12-04T22:00:00Z',
  isMine: false,
  likeCount: 2,
  likedByMe: false,
  topLiker: { userId: 'u9', handle: 'orso.verde' },
};

describe('ChatLikersSheet', () => {
  it('elenca chi ha messo like al messaggio', async () => {
    setFakeRpc({
      get_chat_message_likers: [
        { user_id: 'u9', handle: 'orso.verde', created_at: '2026-12-04T22:30:00Z' },
        { user_id: 'u8', handle: 'lupo.nero', created_at: '2026-12-04T22:20:00Z' },
      ],
    });
    const { Wrapper } = createQueryWrapper();
    await render(<ChatLikersSheet message={message} onClose={jest.fn()} />, { wrapper: Wrapper });
    expect(await screen.findByText('chat:likedBy')).toBeOnTheScreen();
    expect(await screen.findByText('@orso.verde')).toBeOnTheScreen();
    expect(screen.getByText('@lupo.nero')).toBeOnTheScreen();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_chat_message_likers', {
      p_message_id: 'm1',
      p_limit: 100,
    });
  });

  it('da chi ha messo like posso chiedere di seguire, ma non sulla mia riga', async () => {
    const person = { age_band: '25-34', gender: 'female', is_creator: false, follows_me: false };
    setFakeRpc({
      get_chat_message_likers: [
        {
          ...person,
          user_id: 'u9',
          handle: 'orso.verde',
          created_at: '2026-12-04T22:30:00Z',
          follow_state: 'none',
          is_me: false,
        },
        {
          ...person,
          user_id: 'me',
          handle: 'lince.rosso',
          created_at: '2026-12-04T22:20:00Z',
          follow_state: 'none',
          is_me: true,
        },
      ],
      request_follow: null,
    });
    const { Wrapper } = createQueryWrapper();
    await render(<ChatLikersSheet message={message} onClose={jest.fn()} />, { wrapper: Wrapper });
    const follow = await screen.findByRole('button', {
      name: 'ui:follow.a11yRequest({"handle":"@orso.verde"})',
    });
    expect(screen.queryByRole('button', { name: /lince\.rosso/ })).toBeNull();
    await fireEvent.press(follow);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('request_follow', { p_user_id: 'u9' });
  });

  it('senza messaggio è chiuso e non chiede nulla', async () => {
    setFakeRpc({});
    const { Wrapper } = createQueryWrapper();
    await render(<ChatLikersSheet message={null} onClose={jest.fn()} />, { wrapper: Wrapper });
    expect(screen.queryByText('chat:likedBy')).toBeNull();
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('get_chat_message_likers', expect.anything());
  });

  it('un errore del server compare in chiaro', async () => {
    fakeSupabase.rpc.mockImplementation(async () => ({
      data: null,
      error: { message: 'MESSAGE_NOT_FOUND' },
    }));
    const { Wrapper } = createQueryWrapper();
    await render(<ChatLikersSheet message={message} onClose={jest.fn()} />, { wrapper: Wrapper });
    expect(await screen.findByText('chat:likersError')).toBeOnTheScreen();
  });
});
