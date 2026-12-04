import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { InfiniteData } from '@tanstack/react-query';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { FeedPost, PostComment } from './domain/types';
import {
  useAddComment,
  useCommentLikers,
  useComments,
  useDeleteComment,
  useToggleCommentLike,
} from './hooks';
import { commentsKey, FEED_KEY } from './keys';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

const row = (id: string, overrides: Record<string, unknown> = {}) => ({
  comment_id: id,
  user_id: 'u2',
  handle: 'gatto.blu',
  text: id,
  created_at: '2026-12-04T10:00:00Z',
  is_mine: false,
  can_delete: false,
  ...overrides,
});

const comment = (id: string, overrides: Partial<PostComment> = {}): PostComment => ({
  id,
  parentId: null,
  userId: 'u2',
  handle: 'gatto.blu',
  text: id,
  createdAt: '2026-12-04T10:00:00Z',
  isMine: false,
  canDelete: false,
  likeCount: 1,
  likedByMe: false,
  replyCount: 0,
  topLiker: null,
  ...overrides,
});

const feedPost = (commentCount: number): FeedPost => ({
  id: 'p1',
  authorId: 'u1',
  authorHandle: 'volpe.viola',
  venueName: 'Arena',
  nightDate: '2026-12-03',
  caption: null,
  hasPhoto: false,
  visibleFrom: '2026-12-04T05:00:00+00:00',
  expiresAt: '2026-12-11T05:00:00+00:00',
  likeCount: 0,
  commentCount,
  likedByMe: false,
  isMine: false,
});

type Pages = InfiniteData<PostComment[], string | undefined>;
const seed = (client: ReturnType<typeof createQueryWrapper>['client'], comments: PostComment[]) => {
  client.setQueryData<Pages>(commentsKey('p1'), { pages: [comments], pageParams: [undefined] });
  client.setQueryData<InfiniteData<FeedPost[]>>(FEED_KEY, {
    pages: [[feedPost(5)]],
    pageParams: [undefined],
  });
};
const cached = (client: ReturnType<typeof createQueryWrapper>['client']) =>
  client.getQueryData<Pages>(commentsKey('p1'))?.pages[0] ?? [];

describe('useComments: risposte', () => {
  it('raggruppa le risposte sotto il loro commento principale', async () => {
    setFakeRpc({
      get_post_comments: [
        row('r1', { parent_id: 'c1', created_at: '2026-12-04T11:00:00Z' }),
        row('c1'),
      ],
    });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useComments('p1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.threads).toHaveLength(1));
    expect(result.current.threads[0]?.replies.map((reply) => reply.id)).toEqual(['r1']);
  });

  it('la pagina piena si misura sui commenti principali: tante risposte non promettono pagine vecchie', async () => {
    setFakeRpc({
      get_post_comments: [
        ...Array.from({ length: 31 }, (_, i) => row(`r${i}`, { parent_id: 'c1' })),
        row('c1'),
      ],
    });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useComments('p1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.threads).toHaveLength(1));
    expect(result.current.hasOlder).toBe(false);
  });

  it('con 30 commenti principali il cursore è il più vecchio di loro', async () => {
    const tops = Array.from({ length: 30 }, (_, i) =>
      row(`c${i}`, { created_at: `2026-12-04T10:${String(59 - i).padStart(2, '0')}:00Z` }),
    );
    setFakeRpc({ get_post_comments: tops });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useComments('p1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.hasOlder).toBe(true));
    await act(async () => result.current.loadOlder());
    await waitFor(() =>
      expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_comments', {
        p_post_id: 'p1',
        p_before: '2026-12-04T10:30:00Z',
        p_limit: 30,
      }),
    );
  });
});

describe('useToggleCommentLike', () => {
  it('il cuore cambia subito e poi vale il contatore del server', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    fakeSupabase.rpc.mockImplementation(async (name: string) => {
      if (name !== 'set_post_comment_like') return { data: [], error: null };
      await gate;
      return { data: [{ like_count: 5, liked_by_me: true }], error: null };
    });
    const { Wrapper, client } = createQueryWrapper();
    seed(client, [comment('c1')]);
    const { result } = await renderHook(() => useToggleCommentLike('p1'), { wrapper: Wrapper });
    await act(async () => {
      result.current.mutate({ commentId: 'c1', liked: true });
    });
    await waitFor(() => expect(cached(client)[0]).toMatchObject({ likedByMe: true, likeCount: 2 }));
    await act(async () => release());
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(cached(client)[0]).toMatchObject({ likedByMe: true, likeCount: 5 });
  });

  it('se il server rifiuta il cuore torna com’era', async () => {
    const base = fakeSupabase.rpc.getMockImplementation();
    setFakeRpc({ get_post_comments: [] });
    fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown) =>
      name === 'set_post_comment_like'
        ? { data: null, error: { message: 'COMMENT_NOT_FOUND' } }
        : (base?.(name, args) ?? { data: null, error: null }),
    );
    const { Wrapper, client } = createQueryWrapper();
    seed(client, [comment('c1')]);
    const { result } = await renderHook(() => useToggleCommentLike('p1'), { wrapper: Wrapper });
    await act(async () => {
      result.current.mutate({ commentId: 'c1', liked: true });
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(cached(client)[0]).toMatchObject({ likedByMe: false, likeCount: 1 });
  });

  it('a like riuscito ricarica i commenti (il liker da mostrare lo sceglie il server)', async () => {
    setFakeRpc({
      set_post_comment_like: [{ like_count: 2, liked_by_me: true }],
      get_post_comments: [],
    });
    const { Wrapper, client } = createQueryWrapper();
    seed(client, [comment('c1')]);
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    const { result } = await renderHook(() => useToggleCommentLike('p1'), { wrapper: Wrapper });
    await act(async () => result.current.mutateAsync({ commentId: 'c1', liked: true }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: commentsKey('p1') });
  });
});

describe('useAddComment: risposta', () => {
  it('con un commento principale lo passa al server e conta un commento in più', async () => {
    setFakeRpc({
      add_post_comment: [{ comment_id: 'r9', created_at: '2026-12-04T12:00:00Z' }],
      get_post_comments: [],
    });
    const { Wrapper, client } = createQueryWrapper();
    seed(client, [comment('c1')]);
    const { result } = await renderHook(() => useAddComment('p1', 'c1'), { wrapper: Wrapper });
    await act(async () => result.current.mutateAsync('@gatto.blu ciao'));
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('add_post_comment', {
      p_post_id: 'p1',
      p_text: '@gatto.blu ciao',
      p_parent_id: 'c1',
    });
    expect(
      client.getQueryData<InfiniteData<FeedPost[]>>(FEED_KEY)?.pages[0]?.[0]?.commentCount,
    ).toBe(6);
  });
});

describe('useDeleteComment: risposte', () => {
  it('eliminare un commento con risposte scala anche le sue risposte', async () => {
    setFakeRpc({ delete_post_comment: null, get_post_comments: [] });
    const { Wrapper, client } = createQueryWrapper();
    seed(client, [comment('c1', { replyCount: 2 })]);
    const { result } = await renderHook(() => useDeleteComment('p1'), { wrapper: Wrapper });
    await act(async () => result.current.mutateAsync('c1'));
    expect(
      client.getQueryData<InfiniteData<FeedPost[]>>(FEED_KEY)?.pages[0]?.[0]?.commentCount,
    ).toBe(2);
  });
});

describe('useCommentLikers', () => {
  it('non chiede nulla finché nessun commento è scelto e non salva su disco', async () => {
    setFakeRpc({
      get_post_comment_likers: [
        { user_id: 'u3', handle: 'orso.verde', created_at: '2026-12-04T12:00:00Z' },
      ],
    });
    const { Wrapper, client } = createQueryWrapper();
    const idle = await renderHook(() => useCommentLikers(null), { wrapper: Wrapper });
    expect(idle.result.current.fetchStatus).toBe('idle');
    const { result } = await renderHook(() => useCommentLikers('c1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data?.[0]?.handle).toBe('orso.verde'));
    expect(client.getQueryCache().find({ queryKey: ['commentLikers', 'c1'] })?.meta).toEqual({
      persist: false,
    });
  });
});
