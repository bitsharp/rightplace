import { fireEvent, render, screen } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { FeedPost } from '../domain/types';
import { PostLikersSheet } from './PostLikersSheet';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const POST: FeedPost = {
  id: 'p1',
  authorId: 'u2',
  authorHandle: 'volpe.viola',
  venueName: 'Arena Club',
  nightDate: '2026-12-17',
  caption: null,
  hasPhoto: false,
  visibleFrom: '2026-12-18T05:00:00Z',
  expiresAt: '2099-01-01T00:00:00Z',
  likeCount: 1,
  commentCount: 0,
  likedByMe: false,
  isMine: false,
};

const LIKER = {
  user_id: 'u9',
  handle: 'gatto.blu',
  liked_at: '2026-12-18T08:00:00Z',
  age_band: '25-34',
  gender: 'male',
  is_creator: false,
  follow_state: 'none',
  follows_me: false,
  is_me: false,
};

describe('PostLikersSheet', () => {
  it('anche chi non è l’autore vede chi ha messo like e può chiedere di seguirlo', async () => {
    setFakeRpc({ get_post_likers: [LIKER], request_follow: null });
    const { Wrapper } = createQueryWrapper();
    await render(<PostLikersSheet post={POST} onClose={jest.fn()} />, { wrapper: Wrapper });
    expect(await screen.findByText('@gatto.blu')).toBeOnTheScreen();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_likers', {
      p_post_id: 'p1',
      p_limit: 100,
    });
    await fireEvent.press(
      screen.getByRole('button', { name: 'ui:follow.a11yRequest({"handle":"@gatto.blu"})' }),
    );
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('request_follow', { p_user_id: 'u9' });
  });

  it('senza post è chiuso e non chiede nulla', async () => {
    setFakeRpc({});
    const { Wrapper } = createQueryWrapper();
    await render(<PostLikersSheet post={null} onClose={jest.fn()} />, { wrapper: Wrapper });
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('get_post_likers', expect.anything());
  });

  it('"Chiudi" chiude', async () => {
    setFakeRpc({ get_post_likers: [] });
    const onClose = jest.fn();
    const { Wrapper } = createQueryWrapper();
    await render(<PostLikersSheet post={POST} onClose={onClose} />, { wrapper: Wrapper });
    await fireEvent.press(await screen.findByRole('button', { name: 'feed:post.close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
