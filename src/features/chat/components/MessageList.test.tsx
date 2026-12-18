import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { FlatList } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import type { ChatMessage } from '../domain/messages';
import { MessageList } from './MessageList';

const message = (id: string, overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id,
  userId: 'u2',
  handle: 'volpe.viola',
  kind: 'text',
  text: `testo ${id}`,
  createdAt: '2026-12-04T22:00:00Z',
  isMine: false,
  likeCount: 0,
  likedByMe: false,
  topLiker: null,
  ...overrides,
});

async function show(messages: ChatMessage[], overrides: Record<string, unknown> = {}) {
  const props = {
    onToggleLike: jest.fn(),
    onOpenLikers: jest.fn(),
    onLongPress: jest.fn(),
    ...overrides,
  };
  await render(
    <GestureHandlerRootView>
      <MessageList
        messages={messages}
        photoUrls={{}}
        avatarUrls={{}}
        hasMore={false}
        onLoadOlder={jest.fn()}
        onRetry={jest.fn()}
        onOpenPhoto={jest.fn()}
        {...props}
      />
    </GestureHandlerRootView>,
  );
  return props;
}

describe('MessageList: like', () => {
  it('sotto la bolla mostra il conteggio e, con la foto non visibile, l’iniziale del liker', async () => {
    await show([message('m1', { likeCount: 2, topLiker: { userId: 'u9', handle: 'orso.verde' } })]);
    expect(screen.getByText('chat:likes({"count":2})')).toBeOnTheScreen();
    expect(screen.getByText('O', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('con la foto del liker firmata dal server la mostra', async () => {
    await render(
      <MessageList
        messages={[
          message('m1', { likeCount: 1, topLiker: { userId: 'u9', handle: 'orso.verde' } }),
        ]}
        photoUrls={{}}
        avatarUrls={{ u9: 'https://signed.test/a/u9' }}
        hasMore={false}
        onLoadOlder={jest.fn()}
        onRetry={jest.fn()}
        onLongPress={jest.fn()}
        onOpenPhoto={jest.fn()}
        onToggleLike={jest.fn()}
        onOpenLikers={jest.fn()}
      />,
    );
    expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true }).length).toBe(1);
  });

  it('senza like non c’è nessuna riga', async () => {
    await show([message('m1')]);
    expect(screen.queryByTestId('like-summary')).toBeNull();
  });

  it('un tocco sulla riga apre l’elenco di chi ha messo like', async () => {
    const { onOpenLikers } = await show([
      message('m1', { likeCount: 1, topLiker: { userId: 'u9', handle: 'orso.verde' } }),
    ]);
    await fireEvent.press(screen.getByTestId('like-summary'));
    expect(onOpenLikers).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
  });

  it('anche il tocco lungo sulla riga dei like apre l’elenco (per seguire chi ha messo like)', async () => {
    const { onOpenLikers, onLongPress } = await show([
      message('m1', { likeCount: 1, topLiker: { userId: 'u9', handle: 'orso.verde' } }),
    ]);
    await fireEvent(screen.getByTestId('like-summary'), 'longPress');
    expect(onOpenLikers).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    expect(onLongPress).not.toHaveBeenCalled();
  });

  it('il doppio tocco su una foto la mette tra i like', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([message('m1', { kind: 'photo', text: null })]);
    const photo = screen.getByLabelText('ui:photoViewer.open');
    await fireEvent.press(photo);
    await fireEvent.press(photo);
    expect(onToggleLike).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('se la foto è già tra i miei like il doppio tocco la toglie', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([
      message('m1', { kind: 'photo', text: null, likedByMe: true }),
    ]);
    const photo = screen.getByLabelText('ui:photoViewer.open');
    await fireEvent.press(photo);
    await fireEvent.press(photo);
    expect(onToggleLike).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'm1', likedByMe: true }),
    );
    jest.useRealTimers();
  });

  it('il doppio tocco su un messaggio di testo mette il like', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([message('m1')]);
    await fireEvent.press(screen.getByText('testo m1'));
    await fireEvent.press(screen.getByText('testo m1'));
    expect(onToggleLike).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    jest.useRealTimers();
  });

  it('il doppio tocco su un messaggio di testo con il mio like lo toglie', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([message('m1', { likedByMe: true })]);
    await fireEvent.press(screen.getByText('testo m1'));
    await fireEvent.press(screen.getByText('testo m1'));
    expect(onToggleLike).toHaveBeenCalledWith(expect.objectContaining({ likedByMe: true }));
    jest.useRealTimers();
  });

  it('un messaggio ancora in invio non si può mettere tra i like', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([message('m1', { isMine: true, pending: true })]);
    await fireEvent.press(screen.getByText('testo m1'));
    await fireEvent.press(screen.getByText('testo m1'));
    expect(onToggleLike).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('anche le mie foto già inviate hanno il menu (c’è il Mi piace)', async () => {
    const { onLongPress } = await show([
      message('m1', { kind: 'photo', text: null, isMine: true, likeCount: 0 }),
    ]);
    await fireEvent(screen.getByLabelText('ui:photoViewer.open'), 'longPress');
    expect(onLongPress).toHaveBeenCalled();
  });
});

const QUOTE = {
  available: true as const,
  id: 'm1',
  authorHandle: 'gatto.blu',
  kind: 'text' as const,
  snippet: 'a che ora?',
};

describe('MessageList: risposte', () => {
  afterEach(() => jest.restoreAllMocks());

  it('mostra la citazione sopra la risposta', async () => {
    await show([message('m2', { replyTo: QUOTE }), message('m1', { text: 'a che ora?' })]);
    expect(screen.getByText('@gatto.blu')).toBeOnTheScreen();
  });

  it('toccare la citazione porta al messaggio originale, se è nella lista', async () => {
    const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation();
    await show([message('m2', { replyTo: QUOTE }), message('m1', { text: 'a che ora?' })]);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:reply.openQuote' }));
    expect(scrollToIndex).toHaveBeenCalledWith(expect.objectContaining({ index: 1 }));
  });

  it('se il messaggio citato non è caricato la citazione non scorre da nessuna parte', async () => {
    const scrollToIndex = jest.spyOn(FlatList.prototype, 'scrollToIndex').mockImplementation();
    await show([message('m2', { replyTo: QUOTE })]);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:reply.openQuote' }));
    expect(scrollToIndex).not.toHaveBeenCalled();
  });

  it('scorrendo a destra una bolla consegnata si risponde a quel messaggio', async () => {
    const onReply = jest.fn();
    await show([message('m1')], { onReply });
    await act(async () => {
      fireGestureHandler(getByGestureTestId('swipe-reply'), [
        { translationX: 10 },
        { translationX: 90 },
      ]);
    });
    expect(onReply).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
  });

  it('un messaggio ancora in invio non si può citare', async () => {
    const onReply = jest.fn();
    await show([message('tmp-1', { isMine: true, pending: true })], { onReply });
    expect(() => getByGestureTestId('swipe-reply')).toThrow();
  });
});
