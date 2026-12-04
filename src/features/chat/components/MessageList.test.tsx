import { fireEvent, render, screen } from '@testing-library/react-native';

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
    <MessageList
      messages={messages}
      photoUrls={{}}
      avatarUrls={{}}
      hasMore={false}
      onLoadOlder={jest.fn()}
      onRetry={jest.fn()}
      onOpenPhoto={jest.fn()}
      {...props}
    />,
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

  it('il doppio tocco su una foto la mette tra i like (una sola volta se già messo)', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([message('m1', { kind: 'photo', text: null })]);
    const photo = screen.getByLabelText('ui:photoViewer.open');
    await fireEvent.press(photo);
    await fireEvent.press(photo);
    expect(onToggleLike).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('se la foto è già tra i miei like il doppio tocco non la toglie', async () => {
    jest.useFakeTimers();
    const { onToggleLike } = await show([
      message('m1', { kind: 'photo', text: null, likedByMe: true }),
    ]);
    const photo = screen.getByLabelText('ui:photoViewer.open');
    await fireEvent.press(photo);
    await fireEvent.press(photo);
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
