import { RpcError } from '@/lib/rpcError';
import { fakeSupabase } from '@/test/fakeSupabase';

import {
  fetchChatMessageLikers,
  fetchMyChatRooms,
  fetchRoomMembers,
  fetchPhotoUrls,
  fetchRoomMessages,
  reportMessage,
  sendChatMessage,
  setChatMessageLike,
  deleteChatMessage,
} from './api';

const respondWith = (data: unknown, error: unknown = null) =>
  fakeSupabase.rpc.mockResolvedValueOnce({ data, error });

const roomRow = (overrides: Record<string, unknown> = {}) => ({
  room_id: 'r1',
  venue_id: 'v1',
  venue_name: 'Arena Club',
  event_id: null,
  event_name: null,
  expires_at: '2026-11-09T04:00:00Z',
  friends_inside: 2,
  photo_count: 1,
  last_kind: 'text',
  last_text: 'ci vediamo alle 11',
  last_handle: 'volpe.viola',
  last_at: '2026-11-07T22:00:00Z',
  ...overrides,
});

const messageRow = (overrides: Record<string, unknown> = {}) => ({
  message_id: 'm1',
  user_id: 'u1',
  handle: 'volpe.viola',
  kind: 'text',
  text: 'ciao',
  created_at: '2026-11-07T22:00:00Z',
  is_mine: false,
  ...overrides,
});

describe('fetchMyChatRooms', () => {
  it('chiama get_my_chat_rooms e converte le righe', async () => {
    respondWith([roomRow()]);
    await expect(fetchMyChatRooms()).resolves.toEqual([
      {
        roomId: 'r1',
        venueId: 'v1',
        venueName: 'Arena Club',
        eventId: null,
        eventName: null,
        expiresAt: '2026-11-09T04:00:00Z',
        friendsInside: 2,
        photoCount: 1,
        lastKind: 'text',
        lastText: 'ci vediamo alle 11',
        lastHandle: 'volpe.viola',
        lastAt: '2026-11-07T22:00:00Z',
      },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_my_chat_rooms', undefined);
  });

  it('accetta una stanza ancora senza messaggi visibili', async () => {
    respondWith([roomRow({ last_kind: null, last_text: null, last_handle: null, last_at: null })]);
    const [room] = await fetchMyChatRooms();
    expect(room).toMatchObject({ lastKind: null, lastText: null, lastHandle: null, lastAt: null });
  });

  it('rifiuta una risposta con forma inattesa', async () => {
    respondWith([{ room_id: 'r1' }]);
    await expect(fetchMyChatRooms()).rejects.toThrow();
  });
});

describe('fetchRoomMessages', () => {
  it('chiama get_room_messages e converte i messaggi', async () => {
    respondWith([messageRow({ is_mine: true })]);
    await expect(fetchRoomMessages('r1')).resolves.toEqual([
      {
        id: 'm1',
        userId: 'u1',
        handle: 'volpe.viola',
        kind: 'text',
        text: 'ciao',
        createdAt: '2026-11-07T22:00:00Z',
        isMine: true,
        likeCount: 0,
        likedByMe: false,
        topLiker: null,
        replyTo: null,
      },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_room_messages', {
      p_room_id: 'r1',
      p_before: null,
      p_limit: 50,
    });
  });

  it('per le pagine più vecchie passa p_before', async () => {
    respondWith([]);
    await fetchRoomMessages('r1', '2026-11-07T22:00:00Z');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_room_messages', {
      p_room_id: 'r1',
      p_before: '2026-11-07T22:00:00Z',
      p_limit: 50,
    });
  });

  it('propaga NOT_ROOM_MEMBER come errore tipizzato', async () => {
    respondWith(null, { message: 'NOT_ROOM_MEMBER' });
    await expect(fetchRoomMessages('r1')).rejects.toEqual(new RpcError('NOT_ROOM_MEMBER'));
  });
});

describe('risposte nella chat di serata', () => {
  it('fetchRoomMessages legge la citazione visibile', async () => {
    respondWith([
      messageRow({
        reply_to: { id: 'm0', author_handle: 'gatto.blu', kind: 'text', snippet: 'a che ora?' },
      }),
    ]);
    const [message] = await fetchRoomMessages('r1');
    expect(message?.replyTo).toEqual({
      available: true,
      id: 'm0',
      authorHandle: 'gatto.blu',
      kind: 'text',
      snippet: 'a che ora?',
    });
  });

  it('fetchRoomMessages legge la citazione non disponibile', async () => {
    respondWith([messageRow({ reply_to: { id: 'm0', unavailable: true } })]);
    const [message] = await fetchRoomMessages('r1');
    expect(message?.replyTo).toEqual({ available: false, id: 'm0' });
  });

  it('prima del db push (nessun reply_to) o senza risposta il messaggio non ha citazione', async () => {
    respondWith([messageRow(), messageRow({ message_id: 'm2', reply_to: null })]);
    const rows = await fetchRoomMessages('r1');
    expect(rows.map((row) => row.replyTo ?? null)).toEqual([null, null]);
  });

  it('sendChatMessage passa p_reply_to solo quando si risponde', async () => {
    respondWith([{ message_id: 'm9', created_at: '2026-11-07T22:01:00Z' }]);
    await sendChatMessage('r1', { text: 'ok', replyTo: 'm0' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('send_chat_message', {
      p_room_id: 'r1',
      p_text: 'ok',
      p_photo_path: null,
      p_reply_to: 'm0',
    });
  });

  it('INVALID_REPLY è un errore tipizzato', async () => {
    respondWith(null, { message: 'INVALID_REPLY' });
    await expect(sendChatMessage('r1', { text: 'x', replyTo: 'm0' })).rejects.toEqual(
      new RpcError('INVALID_REPLY'),
    );
  });
});

describe('sendChatMessage', () => {
  it('invia un testo', async () => {
    respondWith([{ message_id: 'm9', created_at: '2026-11-07T22:01:00Z' }]);
    await expect(sendChatMessage('r1', { text: 'ciao' })).resolves.toEqual({
      messageId: 'm9',
      createdAt: '2026-11-07T22:01:00Z',
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('send_chat_message', {
      p_room_id: 'r1',
      p_text: 'ciao',
      p_photo_path: null,
    });
  });

  it('invia una foto con il path caricato', async () => {
    respondWith([{ message_id: 'm9', created_at: '2026-11-07T22:01:00Z' }]);
    await sendChatMessage('r1', { photoPath: 'u1/abc.jpg' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('send_chat_message', {
      p_room_id: 'r1',
      p_text: null,
      p_photo_path: 'u1/abc.jpg',
    });
  });

  it.each(['NOT_ROOM_MEMBER', 'INVALID_PHOTO_PATH', 'INVALID_MESSAGE'] as const)(
    'propaga %s come errore tipizzato',
    async (code) => {
      respondWith(null, { message: code });
      await expect(sendChatMessage('r1', { text: 'x' })).rejects.toEqual(new RpcError(code));
    },
  );
});

describe('fetchPhotoUrls', () => {
  it('chiama la Edge Function e restituisce gli URL per id messaggio', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({
      data: { urls: [{ messageId: 'm1', url: 'https://signed.test/a' }] },
      error: null,
    });
    await expect(fetchPhotoUrls(['m1', 'm2'])).resolves.toEqual({ m1: 'https://signed.test/a' });
    expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('chat-photo-urls', {
      body: { messageIds: ['m1', 'm2'] },
    });
  });

  it('senza id non chiama la rete', async () => {
    await expect(fetchPhotoUrls([])).resolves.toEqual({});
    expect(fakeSupabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('un errore della funzione diventa UNKNOWN, senza dettagli', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(fetchPhotoUrls(['m1'])).rejects.toEqual(new RpcError('UNKNOWN'));
  });
});

describe('reportMessage', () => {
  it('segnala il messaggio con target_kind message', async () => {
    respondWith(null);
    await reportMessage('m1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('report', {
      p_target_kind: 'message',
      p_target_id: 'm1',
      p_reason: null,
    });
  });
});

describe('like ai messaggi', () => {
  it('fetchRoomMessages legge conteggio, mio like e liker da mostrare', async () => {
    respondWith([
      messageRow({
        like_count: 3,
        liked_by_me: true,
        top_liker: { user_id: 'u9', handle: 'orso.verde' },
      }),
    ]);
    await expect(fetchRoomMessages('r1')).resolves.toMatchObject([
      { likeCount: 3, likedByMe: true, topLiker: { userId: 'u9', handle: 'orso.verde' } },
    ]);
  });

  it('deleteChatMessage chiede al server di cancellare quel messaggio', async () => {
    respondWith(null);
    await deleteChatMessage('m1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('delete_chat_message', { p_message_id: 'm1' });
  });

  it('setChatMessageLike manda lo stato voluto e restituisce il contatore del server', async () => {
    respondWith([{ like_count: 2, liked_by_me: true }]);
    await expect(setChatMessageLike('m1', true)).resolves.toEqual({
      likeCount: 2,
      likedByMe: true,
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_chat_message_like', {
      p_message_id: 'm1',
      p_liked: true,
    });
  });

  it('MESSAGE_NOT_FOUND è un errore tipizzato', async () => {
    respondWith(null, { message: 'MESSAGE_NOT_FOUND' });
    await expect(setChatMessageLike('m1', true)).rejects.toEqual(new RpcError('MESSAGE_NOT_FOUND'));
  });

  it('fetchChatMessageLikers converte l’elenco', async () => {
    respondWith([{ user_id: 'u9', handle: 'orso.verde', created_at: '2026-12-04T12:00:00Z' }]);
    await expect(fetchChatMessageLikers('m1')).resolves.toMatchObject([
      { userId: 'u9', handle: 'orso.verde', likedAt: '2026-12-04T12:00:00Z' },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_chat_message_likers', {
      p_message_id: 'm1',
      p_limit: 100,
    });
  });
});

describe('fetchRoomMembers', () => {
  it('chiede al server i membri della chat e li restituisce come id e handle', async () => {
    respondWith([{ user_id: 'u2', handle: 'volpe.viola' }]);
    await expect(fetchRoomMembers('r1')).resolves.toEqual([
      { userId: 'u2', handle: 'volpe.viola' },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_room_members', { p_room_id: 'r1' });
  });
});
