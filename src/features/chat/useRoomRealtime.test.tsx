import { renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';

import { fakeChannels, fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { ChatMessage } from './domain/messages';
import { roomMessagesKey } from './keys';
import { useRoomRealtime } from './useRoomRealtime';

const me = { userId: 'me', handle: 'lince.rosso' };
const knownMessage = (userId: string, handle: string): ChatMessage => ({
  id: `old-${userId}`,
  userId,
  handle,
  kind: 'text',
  text: 'prima',
  createdAt: '2026-11-07T21:00:00Z',
  isMine: false,
});

const insertRow = (overrides: Record<string, unknown> = {}) => ({
  id: 'm1',
  room_id: 'r1',
  user_id: 'amico',
  kind: 'text',
  text: 'ciao',
  photo_path: null,
  created_at: '2026-11-07T22:00:00Z',
  ...overrides,
});

let appStateHandler: (state: AppStateStatus) => void = () => undefined;
const removeAppListener = jest.fn();

beforeEach(() => {
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler;
    return { remove: removeAppListener };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function setup() {
  const wrapper = createQueryWrapper();
  wrapper.client.setQueryData<ChatMessage[]>(roomMessagesKey('r1'), [
    knownMessage('amico', 'volpe.viola'),
  ]);
  const view = await renderHook(() => useRoomRealtime('r1', me), {
    wrapper: wrapper.Wrapper,
  });
  return { ...wrapper, ...view };
}

const cached = (client: ReturnType<typeof createQueryWrapper>['client']) =>
  client.getQueryData<ChatMessage[]>(roomMessagesKey('r1')) ?? [];

describe('useRoomRealtime', () => {
  it('si iscrive agli INSERT di chat_messages e ai like, filtrati per stanza (stesso canale)', async () => {
    await setup();
    expect(fakeSupabase.channel).toHaveBeenCalledWith('room:r1');
    expect(fakeChannels[0]?.filters).toEqual([
      { event: 'INSERT', schema: 'public', table: 'chat_messages', filter: 'room_id=eq.r1' },
      { event: '*', schema: 'public', table: 'chat_message_likes', filter: 'room_id=eq.r1' },
      // a DELETE cannot be filtered by room: it carries only the id
      { event: 'DELETE', schema: 'public', table: 'chat_messages' },
    ]);
  });

  it('un messaggio cancellato dall’autore sparisce dalla lista', async () => {
    const { client } = await setup();
    fakeChannels[0]?.emitDelete({ id: 'old-amico' });
    expect(cached(client)).toEqual([]);
  });

  it('una cancellazione di un messaggio di un’altra stanza non cambia nulla', async () => {
    const { client } = await setup();
    fakeChannels[0]?.emitDelete({ id: 'altrove' });
    expect(cached(client)).toHaveLength(1);
  });

  it('un like (o un like tolto) in arrivo ricarica i messaggi una volta sola, anche a raffica', async () => {
    const { client } = await setup();
    jest.useFakeTimers();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fakeChannels[0]?.emitChange({ message_id: 'm1', room_id: 'r1' });
    fakeChannels[0]?.emitChange({ message_id: 'm2', room_id: 'r1' });
    expect(invalidate).not.toHaveBeenCalled();
    jest.advanceTimersByTime(500);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: roomMessagesKey('r1') });
  });

  it('uscendo dalla chat un like in attesa non ricarica più nulla', async () => {
    const { client, unmount } = await setup();
    jest.useFakeTimers();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fakeChannels[0]?.emitChange({ message_id: 'm1', room_id: 'r1' });
    await unmount();
    jest.advanceTimersByTime(1000);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("appende nella cache il messaggio di un autore già noto, con l'handle della cache", async () => {
    const { client } = await setup();
    fakeChannels[0]?.emitInsert(insertRow());
    expect(cached(client).map((m) => m.id)).toEqual(['m1', 'old-amico']);
    expect(cached(client)[0]).toMatchObject({ handle: 'volpe.viola', isMine: false });
  });

  it('un autore sconosciuto (amico di amico) fa ricaricare i messaggi e non aggiunge righe senza handle', async () => {
    const { client } = await setup();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fakeChannels[0]?.emitInsert(insertRow({ id: 'm9', user_id: 'amico.di.amico' }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: roomMessagesKey('r1') });
    expect(cached(client).map((m) => m.id)).toEqual(['old-amico']);
  });

  it("un messaggio di un'altra stanza non cambia nulla", async () => {
    const { client } = await setup();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fakeChannels[0]?.emitInsert(insertRow({ room_id: 'r2' }));
    expect(invalidate).not.toHaveBeenCalled();
    expect(cached(client)).toHaveLength(1);
  });

  it('lo stesso id consegnato due volte resta una sola riga', async () => {
    const { client } = await setup();
    fakeChannels[0]?.emitInsert(insertRow());
    fakeChannels[0]?.emitInsert(insertRow());
    expect(cached(client).filter((m) => m.id === 'm1')).toHaveLength(1);
  });

  it('se la lista non è ancora stata caricata non crea una cache parziale', async () => {
    const wrapper = createQueryWrapper();
    await renderHook(() => useRoomRealtime('r1', me), { wrapper: wrapper.Wrapper });
    fakeChannels[0]?.emitInsert(insertRow());
    expect(wrapper.client.getQueryData(roomMessagesKey('r1'))).toBeUndefined();
  });

  it("quando l'app torna attiva si riconnette e ricarica i messaggi persi", async () => {
    const { client } = await setup();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    appStateHandler('active');
    expect(fakeSupabase.removeChannel).toHaveBeenCalledWith(fakeChannels[0]);
    expect(fakeChannels).toHaveLength(2);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: roomMessagesKey('r1') });
  });

  it('in background non fa nulla', async () => {
    await setup();
    appStateHandler('background');
    expect(fakeChannels).toHaveLength(1);
  });

  it('dopo un errore del canale riprova con backoff 1 s, poi 2 s', async () => {
    await setup();
    jest.useFakeTimers();
    fakeChannels[0]?.emitStatus('CHANNEL_ERROR');
    expect(fakeChannels).toHaveLength(1);
    jest.advanceTimersByTime(1000);
    expect(fakeChannels).toHaveLength(2);
    fakeChannels[1]?.emitStatus('TIMED_OUT');
    jest.advanceTimersByTime(1999);
    expect(fakeChannels).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(fakeChannels).toHaveLength(3);
  });

  it('ricollegato con successo ricarica i messaggi e riparte dal backoff iniziale', async () => {
    const { client } = await setup();
    jest.useFakeTimers();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    fakeChannels[0]?.emitStatus('CHANNEL_ERROR');
    jest.advanceTimersByTime(1000);
    fakeChannels[1]?.emitStatus('SUBSCRIBED');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: roomMessagesKey('r1') });
    fakeChannels[1]?.emitStatus('CLOSED');
    jest.advanceTimersByTime(1000);
    expect(fakeChannels).toHaveLength(3);
  });

  it('alla chiusura causata dal cleanup non si riconnette e rimuove il canale', async () => {
    const { unmount } = await setup();
    jest.useFakeTimers();
    const channel = fakeChannels[0];
    await unmount();
    expect(fakeSupabase.removeChannel).toHaveBeenCalledWith(channel);
    expect(removeAppListener).toHaveBeenCalled();
    channel?.emitStatus('CLOSED');
    jest.advanceTimersByTime(60_000);
    expect(fakeChannels).toHaveLength(1);
  });
});
