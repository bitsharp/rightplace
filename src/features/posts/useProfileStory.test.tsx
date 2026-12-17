import { renderHook, waitFor } from '@testing-library/react-native';

import { setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { storyKey } from './domain/stories';
import { useSeenStories } from './store/seenStories';
import { useProfileStory } from './useProfileStory';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/features/auth/useSession', () => ({ useSession: () => ({ userId: 'me' }) }));

const STORY = { user_id: 'u2', handle: 'volpe.viola', latest_post_at: '2026-11-09T09:00:00Z' };

describe('useProfileStory', () => {
  beforeEach(() => {
    mockPush.mockClear();
    useSeenStories.setState({ seen: [] });
  });

  it('null per chi non ha una storia che posso vedere', async () => {
    setFakeRpc({ get_stories: [STORY], get_story_posts: [] });
    const { result } = await renderHook(() => useProfileStory('u3'), {
      wrapper: createQueryWrapper().Wrapper,
    });
    await waitFor(() => expect(result.current).toBeNull());
  });

  it('per un amico con una storia: anello non visto e apertura della storia', async () => {
    setFakeRpc({ get_stories: [STORY], get_story_posts: [] });
    const { result } = await renderHook(() => useProfileStory('u2'), {
      wrapper: createQueryWrapper().Wrapper,
    });
    await waitFor(() => expect(result.current?.seen).toBe(false));
    result.current?.onOpen();
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/story/[userId]',
      params: { userId: 'u2' },
    });
  });

  it('una storia già vista ha l’anello grigio', async () => {
    useSeenStories.setState({ seen: [storyKey('u2', STORY.latest_post_at)] });
    setFakeRpc({ get_stories: [STORY], get_story_posts: [] });
    const { result } = await renderHook(() => useProfileStory('u2'), {
      wrapper: createQueryWrapper().Wrapper,
    });
    await waitFor(() => expect(result.current?.seen).toBe(true));
  });
});
