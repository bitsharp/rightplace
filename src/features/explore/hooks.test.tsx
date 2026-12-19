import { act, renderHook, waitFor } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import {
  useExternalEvents,
  useOpenVenueFeed,
  useVenueGrid,
  useVenuePosts,
  venueGridKey,
} from './hooks';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

const gridRow = (id: string, newCount = 0) => ({
  venue_id: id,
  name: id,
  kind: 'club',
  post_count: newCount,
  new_count: newCount,
  last_post_at: null,
  cover_post_id: null,
  cover_photo_url: null,
});

const postRow = (id: string) => ({
  post_id: id,
  author_id: 'u1',
  author_handle: 'volpe.viola',
  venue_name: 'Arena',
  night_date: '2026-12-18',
  caption: id,
  has_photo: false,
  visible_from: '2026-12-19T05:00:00+00:00',
  expires_at: '2026-12-26T05:00:00+00:00',
  like_count: 0,
  comment_count: 0,
  liked_by_me: false,
  is_mine: false,
});

const rpcCalls = (name: string) =>
  fakeSupabase.rpc.mock.calls.filter(([called]) => called === name);

describe('useVenueGrid', () => {
  it('legge la griglia della città e non la salva su disco', async () => {
    setFakeRpc({ get_venue_feed_grid: [gridRow('v1', 2)] });
    const { Wrapper, client } = createQueryWrapper();
    const { result } = await renderHook(() => useVenueGrid('milano'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data?.[0]?.newCount).toBe(2));
    expect(client.getQueryCache().find({ queryKey: venueGridKey('milano') })?.meta).toEqual({
      persist: false,
    });
  });
});

describe('useVenuePosts', () => {
  it('con una pagina piena la successiva riparte dal cursore', async () => {
    const full = Array.from({ length: 20 }, (_, i) => postRow(`p${i}`));
    setFakeRpc({
      get_venue_posts: (args: unknown) =>
        (args as { p_before_id: string | null }).p_before_id ? [] : full,
    });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useVenuePosts('v1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.posts).toHaveLength(20));
    await act(async () => result.current.loadMore());
    expect(rpcCalls('get_venue_posts')[1]?.[1]).toMatchObject({
      p_venue_id: 'v1',
      p_before_id: 'p19',
    });
  });
});

describe('useOpenVenueFeed', () => {
  it('aprendo un locale lo segna come visto e ricarica la griglia', async () => {
    setFakeRpc({ get_venue_feed_grid: [gridRow('v1', 2)], mark_venue_feed_seen: null });
    const { Wrapper } = createQueryWrapper();
    const grid = await renderHook(() => useVenueGrid('milano'), { wrapper: Wrapper });
    await waitFor(() => expect(grid.result.current.data).toHaveLength(1));
    await renderHook(() => useOpenVenueFeed('v1'), { wrapper: Wrapper });
    await waitFor(() => expect(rpcCalls('mark_venue_feed_seen')).toHaveLength(1));
    await waitFor(() => expect(rpcCalls('get_venue_feed_grid')).toHaveLength(2));
  });
});

describe('useExternalEvents', () => {
  it('se il server non ha gli eventi la striscia resta vuota', async () => {
    setFakeRpc({ get_external_events: () => Promise.reject(new Error('missing')) });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useExternalEvents('milano'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.isError || result.current.isSuccess).toBe(true));
    expect(result.current.data ?? []).toEqual([]);
  });
});
