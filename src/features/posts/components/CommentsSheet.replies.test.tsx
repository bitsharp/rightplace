import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { CommentsSheet } from './CommentsSheet';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));

const row = (id: string, overrides: Record<string, unknown> = {}) => ({
  comment_id: id,
  parent_id: null,
  user_id: 'u2',
  handle: 'gatto.blu',
  text: `testo ${id}`,
  created_at: `2026-12-04T10:0${id.length}:00Z`,
  is_mine: false,
  can_delete: false,
  like_count: 0,
  liked_by_me: false,
  reply_count: 0,
  top_liker: null,
  ...overrides,
});

const rpcCalls = (name: string) =>
  fakeSupabase.rpc.mock.calls.filter(([called]) => called === name);

function open(highlightId: string | null = null) {
  const { Wrapper } = createQueryWrapper();
  return render(<CommentsSheet postId="p1" onClose={jest.fn()} highlightId={highlightId} />, {
    wrapper: Wrapper,
  });
}

// newest first, like the server: replies after their parent in time
const THREAD = [
  row('r22', {
    parent_id: 'c1',
    handle: 'orso.verde',
    user_id: 'u3',
    created_at: '2026-12-04T12:00:00Z',
  }),
  row('r1', {
    parent_id: 'c1',
    handle: 'volpe.viola',
    user_id: 'u4',
    created_at: '2026-12-04T11:00:00Z',
  }),
  row('c1', { reply_count: 2, created_at: '2026-12-04T10:00:00Z' }),
];

describe('CommentsSheet: like ai commenti', () => {
  afterEach(() => jest.restoreAllMocks());

  it('il cuore mette il like, cambia subito e chiama la RPC', async () => {
    // the list is re-read after a like: the server now says what the like did
    setFakeRpc({
      get_post_comments: () => [
        row('c1', { liked_by_me: rpcCalls('set_post_comment_like').length > 0, like_count: 1 }),
      ],
      set_post_comment_like: [{ like_count: 1, liked_by_me: true }],
    });
    await open();
    await fireEvent.press(await screen.findByLabelText('feed:comments.like'));
    expect(await screen.findByLabelText('feed:comments.unlike')).toBeOnTheScreen();
    await waitFor(() => expect(rpcCalls('set_post_comment_like')).toHaveLength(1));
    expect(rpcCalls('set_post_comment_like')[0]?.[1]).toEqual({
      p_comment_id: 'c1',
      p_liked: true,
    });
  });

  it('un secondo tocco sul cuore pieno toglie il like', async () => {
    setFakeRpc({
      get_post_comments: [row('c1', { liked_by_me: true, like_count: 1 })],
      set_post_comment_like: [{ like_count: 0, liked_by_me: false }],
    });
    await open();
    await fireEvent.press(await screen.findByLabelText('feed:comments.unlike'));
    await waitFor(() => expect(rpcCalls('set_post_comment_like')).toHaveLength(1));
    expect(rpcCalls('set_post_comment_like')[0]?.[1]).toEqual({
      p_comment_id: 'c1',
      p_liked: false,
    });
  });

  it('il doppio tocco sul commento mette il like', async () => {
    setFakeRpc({
      get_post_comments: [row('c1')],
      set_post_comment_like: [{ like_count: 1, liked_by_me: true }],
    });
    await open();
    const target = await screen.findByTestId('comment-c1');
    await fireEvent.press(target);
    await fireEvent.press(target);
    await waitFor(() => expect(rpcCalls('set_post_comment_like')).toHaveLength(1));
  });

  it('se il server rifiuta il like il cuore torna vuoto e compare l’errore', async () => {
    setFakeRpc({ get_post_comments: [row('c1')] });
    const base = fakeSupabase.rpc.getMockImplementation();
    fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown) =>
      name === 'set_post_comment_like'
        ? { data: null, error: { message: 'COMMENT_NOT_FOUND' } }
        : (base?.(name, args) ?? { data: null, error: null }),
    );
    await open();
    await fireEvent.press(await screen.findByLabelText('feed:comments.like'));
    expect(await screen.findByText('errors:rpc.COMMENT_NOT_FOUND')).toBeOnTheScreen();
    expect(screen.getByLabelText('feed:comments.like')).toBeOnTheScreen();
  });

  it('senza like non c’è la riga del liker; con un like mostra il conteggio e l’iniziale se la foto non è visibile', async () => {
    setFakeRpc({
      get_post_comments: [
        row('c1'),
        row('c2', {
          like_count: 3,
          top_liker: { user_id: 'u9', handle: 'orso.verde' },
          created_at: '2026-12-04T09:00:00Z',
        }),
      ],
    });
    await open();
    expect(await screen.findByText('feed:comments.likes({"count":3})')).toBeOnTheScreen();
    expect(screen.queryByText('feed:comments.likes({"count":0})')).toBeNull();
    expect(screen.getByText('O', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('la riga del liker mostra la foto solo se il server l’ha firmata', async () => {
    fakeSupabase.functions.invoke.mockResolvedValue({
      data: { urls: [{ userId: 'u9', url: 'https://signed.test/a/u9' }] },
      error: null,
    });
    setFakeRpc({
      get_post_comments: [
        row('c1', { like_count: 1, top_liker: { user_id: 'u9', handle: 'orso.verde' } }),
      ],
    });
    await open();
    await screen.findByText('feed:comments.likes({"count":1})');
    await waitFor(() =>
      expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true }).length).toBe(1),
    );
    expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('avatar-urls', {
      body: { userIds: expect.arrayContaining(['u2', 'u9']) },
    });
  });

  it('un tocco sulla riga apre l’elenco di chi ha messo like (nello stesso foglio) e si può tornare', async () => {
    setFakeRpc({
      get_post_comments: [
        row('c1', { like_count: 2, top_liker: { user_id: 'u9', handle: 'orso.verde' } }),
      ],
      get_post_comment_likers: [
        { user_id: 'u9', handle: 'orso.verde', created_at: '2026-12-04T12:00:00Z' },
        { user_id: 'u8', handle: 'lupo.nero', created_at: '2026-12-04T11:00:00Z' },
      ],
    });
    await open();
    await fireEvent.press(await screen.findByLabelText('feed:comments.likesOpen'));
    expect(await screen.findByText('feed:comments.likedBy')).toBeOnTheScreen();
    expect(await screen.findByText('@orso.verde')).toBeOnTheScreen();
    expect(screen.getByText('@lupo.nero')).toBeOnTheScreen();
    expect(rpcCalls('get_post_comment_likers')[0]?.[1]).toEqual({
      p_comment_id: 'c1',
      p_limit: 100,
    });
    await fireEvent.press(screen.getByRole('button', { name: 'feed:comments.back' }));
    expect(await screen.findByText('testo c1')).toBeOnTheScreen();
  });
});

describe('CommentsSheet: risposte', () => {
  afterEach(() => jest.restoreAllMocks());

  it('le risposte sono chiuse di default e si aprono e chiudono', async () => {
    setFakeRpc({ get_post_comments: THREAD });
    await open();
    await screen.findByText('testo c1');
    expect(screen.queryByText('testo r1')).toBeNull();
    await fireEvent.press(screen.getByText('feed:comments.showReplies({"count":2})'));
    expect(screen.getByText('testo r1')).toBeOnTheScreen();
    expect(screen.getByText('testo r22')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('feed:comments.hideReplies'));
    expect(screen.queryByText('testo r1')).toBeNull();
  });

  it('un commento senza risposte non ha il pulsante', async () => {
    setFakeRpc({ get_post_comments: [row('c1')] });
    await open();
    await screen.findByText('testo c1');
    expect(screen.queryByText(/showReplies/)).toBeNull();
  });

  it('un commento evidenziato dentro una risposta apre quella conversazione', async () => {
    setFakeRpc({ get_post_comments: THREAD });
    await open('r1');
    expect(await screen.findByText('testo r1')).toBeOnTheScreen();
    expect(screen.getAllByTestId('comment-highlighted')).toHaveLength(1);
  });

  it('Rispondi mette il campo in modalità risposta con @handle precompilato', async () => {
    setFakeRpc({ get_post_comments: [row('c1')] });
    await open();
    await fireEvent.press(await screen.findByText('feed:comments.reply'));
    expect(screen.getByText('feed:comments.replyingTo({"handle":"@gatto.blu"})')).toBeOnTheScreen();
    expect(screen.getByLabelText('feed:comments.placeholder').props.value).toBe('@gatto.blu ');
    expect(screen.getByRole('button', { name: 'feed:comments.send' })).toBeDisabled();
  });

  it('la risposta parte con il commento principale e la modalità si chiude', async () => {
    setFakeRpc({
      get_post_comments: [row('c1')],
      add_post_comment: [{ comment_id: 'r9', created_at: '2026-12-04T13:00:00Z' }],
    });
    await open();
    await fireEvent.press(await screen.findByText('feed:comments.reply'));
    await fireEvent.changeText(
      screen.getByLabelText('feed:comments.placeholder'),
      '@gatto.blu ciao',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'feed:comments.send' }));
    await waitFor(() => expect(rpcCalls('add_post_comment')).toHaveLength(1));
    expect(rpcCalls('add_post_comment')[0]?.[1]).toEqual({
      p_post_id: 'p1',
      p_text: '@gatto.blu ciao',
      p_parent_id: 'c1',
    });
    await waitFor(() => expect(screen.queryByText(/replyingTo/)).toBeNull());
    expect(screen.getByLabelText('feed:comments.placeholder').props.value).toBe('');
  });

  it('rispondere a una risposta cita chi l’ha scritta ma si attacca al commento principale', async () => {
    setFakeRpc({
      get_post_comments: THREAD,
      add_post_comment: [{ comment_id: 'r9', created_at: '2026-12-04T13:00:00Z' }],
    });
    await open('r1');
    const replies = await screen.findAllByText('feed:comments.reply');
    // c1, r1 (volpe.viola) and r22: the buttons follow the reading order
    await fireEvent.press(replies[1] as never);
    expect(screen.getByLabelText('feed:comments.placeholder').props.value).toBe('@volpe.viola ');
    await fireEvent.changeText(
      screen.getByLabelText('feed:comments.placeholder'),
      '@volpe.viola eh',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'feed:comments.send' }));
    await waitFor(() => expect(rpcCalls('add_post_comment')).toHaveLength(1));
    expect(rpcCalls('add_post_comment')[0]?.[1]).toMatchObject({ p_parent_id: 'c1' });
  });

  it('la barra “Stai rispondendo a” si chiude e svuota il campo', async () => {
    setFakeRpc({ get_post_comments: [row('c1')] });
    await open();
    await fireEvent.press(await screen.findByText('feed:comments.reply'));
    await fireEvent.press(screen.getByLabelText('feed:comments.cancelReply'));
    expect(screen.queryByText(/replyingTo/)).toBeNull();
    expect(screen.getByLabelText('feed:comments.placeholder').props.value).toBe('');
  });

  it('il tempo sotto il commento è una frase tradotta', async () => {
    const thirteenHoursAgo = new Date(Date.now() - 13 * 3600 * 1000).toISOString();
    setFakeRpc({ get_post_comments: [row('c1', { created_at: thirteenHoursAgo })] });
    await open();
    expect(await screen.findByText('feed:comments.age.hours({"count":13})')).toBeOnTheScreen();
  });
});
