import { RpcError } from '@/lib/rpcError';
import { fakeSupabase } from '@/test/fakeSupabase';

import {
  addComment,
  createPost,
  fetchCommentLikers,
  setCommentLike,
  deleteComment,
  deletePost,
  fetchComments,
  fetchFeedPage,
  fetchPost,
  fetchPostLikers,
  fetchPostPhotoUrls,
  fetchPostTags,
  fetchPostTarget,
  fetchStoryPosts,
  fetchUserPostsPage,
  USER_POSTS_PAGE_SIZE,
  reportComment,
  reportPost,
  setPostLike,
} from './api';

const respondWith = (data: unknown, error: unknown = null) =>
  fakeSupabase.rpc.mockResolvedValueOnce({ data, error });

const postRow = (overrides: Record<string, unknown> = {}) => ({
  post_id: 'p1',
  author_id: 'u1',
  author_handle: 'volpe.viola',
  venue_name: 'Arena Club',
  night_date: '2026-11-08',
  caption: 'Che serata',
  has_photo: true,
  visible_from: '2026-11-09T05:00:00.123456+00:00',
  expires_at: '2026-11-16T05:00:00.123456+00:00',
  like_count: 4,
  comment_count: 2,
  liked_by_me: false,
  is_mine: false,
  ...overrides,
});

const feedPost = {
  id: 'p1',
  authorId: 'u1',
  authorHandle: 'volpe.viola',
  venueName: 'Arena Club',
  nightDate: '2026-11-08',
  caption: 'Che serata',
  hasPhoto: true,
  visibleFrom: '2026-11-09T05:00:00.123456+00:00',
  expiresAt: '2026-11-16T05:00:00.123456+00:00',
  likeCount: 4,
  commentCount: 2,
  likedByMe: false,
  isMine: false,
};

describe('fetchUserPostsPage', () => {
  it('chiede i post di una persona con il cursore composto e 30 per pagina', async () => {
    respondWith([postRow()]);
    await expect(
      fetchUserPostsPage('u1', { beforeVisible: '2026-11-09T05:00:00.1+00:00', beforeId: 'p0' }),
    ).resolves.toEqual([feedPost]);
    expect(USER_POSTS_PAGE_SIZE).toBe(30);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_user_posts', {
      p_user_id: 'u1',
      p_before_visible: '2026-11-09T05:00:00.1+00:00',
      p_before_id: 'p0',
      p_limit: 30,
    });
  });

  it('la prima pagina parte senza cursore', async () => {
    respondWith([]);
    await expect(fetchUserPostsPage('u1')).resolves.toEqual([]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_user_posts', {
      p_user_id: 'u1',
      p_before_visible: null,
      p_before_id: null,
      p_limit: 30,
    });
  });

  it('un errore del server diventa un errore tipizzato', async () => {
    respondWith(null, { message: 'NOT_AUTHENTICATED' });
    await expect(fetchUserPostsPage('u1')).rejects.toEqual(new RpcError('NOT_AUTHENTICATED'));
  });
});

describe('fetchPostTarget', () => {
  it('senza righe non si può postare', async () => {
    respondWith([]);
    await expect(fetchPostTarget()).resolves.toBeNull();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_target', undefined);
  });

  it('con una riga restituisce il bersaglio', async () => {
    respondWith([
      {
        night_id: 'n1',
        event_id: null,
        venue_name: 'Arena Club',
        night_date: '2026-11-08',
        room_id: 'r1',
      },
    ]);
    await expect(fetchPostTarget()).resolves.toEqual({
      nightId: 'n1',
      eventId: null,
      venueName: 'Arena Club',
      nightDate: '2026-11-08',
      roomId: 'r1',
    });
  });
});

describe('createPost', () => {
  it('passa testo e path dei due file', async () => {
    respondWith([
      { post_id: 'p9', visible_from: '2026-11-09T05:00:00Z', expires_at: '2026-11-16T05:00:00Z' },
    ]);
    await expect(
      createPost({ caption: 'ciao', photoPath: 'u/a.jpg', chatPhotoPath: 'u/b.jpg' }),
    ).resolves.toEqual({
      postId: 'p9',
      visibleFrom: '2026-11-09T05:00:00Z',
      expiresAt: '2026-11-16T05:00:00Z',
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('create_post', {
      p_caption: 'ciao',
      p_photo_path: 'u/a.jpg',
      p_chat_photo_path: 'u/b.jpg',
      p_tagged: null,
      p_audience: null,
    });
  });

  it('passa chi può vedere il post', async () => {
    respondWith([{ post_id: 'p9', visible_from: 'a', expires_at: 'b' }]);
    await createPost({ caption: 'ciao', audience: 'public' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith(
      'create_post',
      expect.objectContaining({ p_audience: 'public' }),
    );
  });

  it('passa le persone taggate', async () => {
    respondWith([{ post_id: 'p9', visible_from: 'a', expires_at: 'b' }]);
    await createPost({ caption: 'ciao', tagged: ['u2', 'u3'] });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith(
      'create_post',
      expect.objectContaining({ p_tagged: ['u2', 'u3'] }),
    );
  });

  it('un testo vuoto parte come null', async () => {
    respondWith([{ post_id: 'p9', visible_from: 'a', expires_at: 'b' }]);
    await createPost({ caption: '   ' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('create_post', {
      p_caption: null,
      p_photo_path: null,
      p_chat_photo_path: null,
      p_tagged: null,
      p_audience: null,
    });
  });

  it.each(['NO_RECENT_DECLARATION', 'INVALID_POST', 'INVALID_PHOTO_PATH'] as const)(
    'propaga %s come errore tipizzato',
    async (code) => {
      respondWith(null, { message: code });
      await expect(createPost({ caption: 'x' })).rejects.toEqual(new RpcError(code));
    },
  );
});

describe('fetchFeedPage', () => {
  it('prima pagina: nessun cursore', async () => {
    respondWith([postRow()]);
    await expect(fetchFeedPage()).resolves.toEqual([feedPost]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_feed', {
      p_before_visible: null,
      p_before_id: null,
      p_limit: 20,
    });
  });

  it('le pagine successive passano il cursore composto, con la precisione del server', async () => {
    respondWith([]);
    await fetchFeedPage({ beforeVisible: '2026-11-09T05:00:00.123456+00:00', beforeId: 'p1' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_feed', {
      p_before_visible: '2026-11-09T05:00:00.123456+00:00',
      p_before_id: 'p1',
      p_limit: 20,
    });
  });

  it('porta chi nominare nella riga "Piace a" (top_liker), null se nessuno', async () => {
    respondWith([
      postRow({ top_liker: { user_id: 'u9', handle: 'gatto.blu' } }),
      postRow({ post_id: 'p2', top_liker: null }),
    ]);
    const [first, second] = await fetchFeedPage();
    expect(first?.topLiker).toEqual({ userId: 'u9', handle: 'gatto.blu' });
    expect(second?.topLiker).toBeNull();
  });

  it('accetta un post senza locale né testo', async () => {
    respondWith([postRow({ venue_name: null, night_date: null, caption: null, has_photo: false })]);
    const [post] = await fetchFeedPage();
    expect(post).toMatchObject({
      venueName: null,
      nightDate: null,
      caption: null,
      hasPhoto: false,
    });
  });

  it('rifiuta una risposta con forma inattesa', async () => {
    respondWith([{ post_id: 'p1' }]);
    await expect(fetchFeedPage()).rejects.toThrow();
  });
});

describe('fetchStoryPosts', () => {
  it('chiede i post di una persona', async () => {
    respondWith([postRow()]);
    await expect(fetchStoryPosts('u1')).resolves.toEqual([feedPost]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_story_posts', { p_user_id: 'u1' });
  });
});

describe('fetchPost', () => {
  it('chiede un solo post e lo restituisce come quelli del feed', async () => {
    respondWith([postRow()]);
    await expect(fetchPost('p1')).resolves.toEqual(feedPost);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post', { p_post_id: 'p1' });
  });

  it('se il server non restituisce righe (scaduto o non visibile) risponde null', async () => {
    respondWith([]);
    await expect(fetchPost('p1')).resolves.toBeNull();
  });
});

describe('fetchPostLikers', () => {
  it('restituisce chi ha messo like (id, handle, quando)', async () => {
    respondWith([{ user_id: 'u2', handle: 'gatto.blu', liked_at: '2026-11-09T10:00:00Z' }]);
    await expect(fetchPostLikers('p1')).resolves.toMatchObject([
      { userId: 'u2', handle: 'gatto.blu', likedAt: '2026-11-09T10:00:00Z' },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_likers', {
      p_post_id: 'p1',
      p_limit: 100,
    });
  });

  it('propaga NOT_FOUND per chi non è l’autore', async () => {
    respondWith(null, { message: 'NOT_FOUND' });
    await expect(fetchPostLikers('p1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});

describe('setPostLike', () => {
  it('imposta il like e restituisce il contatore del server', async () => {
    respondWith([{ like_count: 5, liked_by_me: true }]);
    await expect(setPostLike('p1', true)).resolves.toEqual({ likeCount: 5, likedByMe: true });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_post_like', {
      p_post_id: 'p1',
      p_liked: true,
    });
  });

  it('POST_NOT_FOUND è un errore tipizzato', async () => {
    respondWith(null, { message: 'POST_NOT_FOUND' });
    await expect(setPostLike('p1', true)).rejects.toEqual(new RpcError('POST_NOT_FOUND'));
  });
});

describe('commenti', () => {
  const commentRow = {
    comment_id: 'c1',
    user_id: 'u2',
    handle: 'gatto.blu',
    text: 'bella',
    created_at: '2026-11-09T10:00:00Z',
    is_mine: false,
    can_delete: true,
  };

  it('fetchComments converte le righe e passa il cursore (server senza i campi nuovi: valori neutri)', async () => {
    respondWith([commentRow]);
    await expect(fetchComments('p1', '2026-11-09T11:00:00Z')).resolves.toEqual([
      {
        id: 'c1',
        parentId: null,
        likeCount: 0,
        likedByMe: false,
        replyCount: 0,
        topLiker: null,
        userId: 'u2',
        handle: 'gatto.blu',
        text: 'bella',
        createdAt: '2026-11-09T10:00:00Z',
        isMine: false,
        canDelete: true,
      },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_comments', {
      p_post_id: 'p1',
      p_before: '2026-11-09T11:00:00Z',
      p_limit: 30,
    });
  });

  it('fetchComments legge risposte, like e il liker da mostrare', async () => {
    respondWith([
      {
        ...commentRow,
        comment_id: 'r1',
        parent_id: 'c1',
        like_count: 2,
        liked_by_me: true,
        reply_count: 0,
        top_liker: { user_id: 'u3', handle: 'orso.verde' },
      },
    ]);
    await expect(fetchComments('p1')).resolves.toMatchObject([
      {
        id: 'r1',
        parentId: 'c1',
        likeCount: 2,
        likedByMe: true,
        topLiker: { userId: 'u3', handle: 'orso.verde' },
      },
    ]);
  });

  it('addComment come risposta passa il commento principale', async () => {
    respondWith([{ comment_id: 'c9', created_at: '2026-11-09T12:00:00Z' }]);
    await addComment('p1', '@gatto.blu ciao', 'c1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('add_post_comment', {
      p_post_id: 'p1',
      p_text: '@gatto.blu ciao',
      p_parent_id: 'c1',
    });
  });

  it('setCommentLike manda lo stato voluto e restituisce il contatore del server', async () => {
    respondWith([{ like_count: 3, liked_by_me: true }]);
    await expect(setCommentLike('c1', true)).resolves.toEqual({ likeCount: 3, likedByMe: true });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_post_comment_like', {
      p_comment_id: 'c1',
      p_liked: true,
    });
  });

  it('COMMENT_NOT_FOUND è un errore tipizzato', async () => {
    respondWith(null, { message: 'COMMENT_NOT_FOUND' });
    await expect(setCommentLike('c1', true)).rejects.toEqual(new RpcError('COMMENT_NOT_FOUND'));
  });

  it('fetchCommentLikers converte l’elenco di chi ha messo like', async () => {
    respondWith([{ user_id: 'u3', handle: 'orso.verde', created_at: '2026-11-09T12:00:00Z' }]);
    await expect(fetchCommentLikers('c1')).resolves.toMatchObject([
      { userId: 'u3', handle: 'orso.verde', likedAt: '2026-11-09T12:00:00Z' },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_comment_likers', {
      p_comment_id: 'c1',
      p_limit: 100,
    });
  });

  it('addComment restituisce id e data', async () => {
    respondWith([{ comment_id: 'c9', created_at: '2026-11-09T12:00:00Z' }]);
    await expect(addComment('p1', 'ciao')).resolves.toEqual({
      id: 'c9',
      createdAt: '2026-11-09T12:00:00Z',
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('add_post_comment', {
      p_post_id: 'p1',
      p_text: 'ciao',
    });
  });

  it('INVALID_COMMENT è un errore tipizzato', async () => {
    respondWith(null, { message: 'INVALID_COMMENT' });
    await expect(addComment('p1', '')).rejects.toEqual(new RpcError('INVALID_COMMENT'));
  });

  it('deleteComment e deletePost chiamano le RPC giuste', async () => {
    respondWith(null);
    await deleteComment('c1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('delete_post_comment', { p_comment_id: 'c1' });
    respondWith(null);
    await deletePost('p1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('delete_post', { p_post_id: 'p1' });
  });
});

describe('moderazione', () => {
  it('segnala un post e un commento con il tipo giusto', async () => {
    respondWith(null);
    await reportPost('p1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('report', {
      p_target_kind: 'post',
      p_target_id: 'p1',
      p_reason: null,
    });
    respondWith(null);
    await reportComment('c1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('report', {
      p_target_kind: 'comment',
      p_target_id: 'c1',
      p_reason: null,
    });
  });
});

describe('fetchPostPhotoUrls', () => {
  it('senza id non chiama la rete', async () => {
    await expect(fetchPostPhotoUrls([])).resolves.toEqual({});
    expect(fakeSupabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('chiede gli URL firmati all’Edge Function', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({
      data: { urls: [{ postId: 'p1', url: 'https://signed.test/p1' }] },
      error: null,
    });
    await expect(fetchPostPhotoUrls(['p1'])).resolves.toEqual({ p1: 'https://signed.test/p1' });
    expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('post-photo-urls', {
      body: { postIds: ['p1'] },
    });
  });

  it('un errore dell’Edge Function diventa un errore tipizzato', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    await expect(fetchPostPhotoUrls(['p1'])).rejects.toBeInstanceOf(RpcError);
  });
});

describe('fetchPostTags', () => {
  it('raggruppa per post le persone taggate che il server mi lascia vedere', async () => {
    respondWith([
      { post_id: 'p1', user_id: 'u2', handle: 'volpe.viola' },
      { post_id: 'p1', user_id: 'u3', handle: 'gatto.blu' },
      { post_id: 'p2', user_id: 'u2', handle: 'volpe.viola' },
    ]);
    await expect(fetchPostTags(['p1', 'p2', 'p3'])).resolves.toEqual({
      p1: [
        { userId: 'u2', handle: 'volpe.viola' },
        { userId: 'u3', handle: 'gatto.blu' },
      ],
      p2: [{ userId: 'u2', handle: 'volpe.viola' }],
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_post_tags', {
      p_post_ids: ['p1', 'p2', 'p3'],
    });
  });
});
