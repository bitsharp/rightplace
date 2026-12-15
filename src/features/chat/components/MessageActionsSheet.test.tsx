import { fireEvent, render, screen } from '@testing-library/react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import type { ChatMessage } from '../domain/messages';
import { MessageActionsSheet } from './MessageActionsSheet';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn(() => true) }));

const message = (overrides: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 'm1',
  userId: 'u2',
  handle: 'volpe.viola',
  kind: 'text',
  text: 'ciao',
  createdAt: '2026-12-04T22:00:00Z',
  isMine: false,
  likeCount: 0,
  likedByMe: false,
  topLiker: null,
  ...overrides,
});

async function open(
  target: ChatMessage,
  onToggleLike = jest.fn(),
  onClose = jest.fn(),
  onReply = jest.fn(),
  onDelete = jest.fn(),
) {
  const { Wrapper } = createQueryWrapper();
  await render(
    <MessageActionsSheet
      message={target}
      onClose={onClose}
      onDone={jest.fn()}
      onToggleLike={onToggleLike}
      onReply={onReply}
      onDelete={onDelete}
    />,
    { wrapper: Wrapper },
  );
  return { onToggleLike, onClose, onReply, onDelete };
}

describe('MessageActionsSheet: Rispondi', () => {
  it('la voce "Rispondi" avvia la risposta a quel messaggio e chiude il menu', async () => {
    const { onReply, onClose } = await open(message());
    await fireEvent.press(screen.getByText('chat:actions.reply'));
    expect(onReply).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('si può rispondere anche a un proprio messaggio e a una foto', async () => {
    await open(message({ isMine: true, kind: 'photo', text: null }));
    expect(screen.getByText('chat:actions.reply')).toBeOnTheScreen();
  });
});

describe('MessageActionsSheet: Mi piace', () => {
  it('su un messaggio senza il mio like propone "Mi piace" e lo mette', async () => {
    const { onToggleLike, onClose } = await open(message());
    await fireEvent.press(screen.getByText('chat:actions.like'));
    expect(onToggleLike).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('se l’ho già messo propone "Non mi piace più"', async () => {
    await open(message({ likedByMe: true }));
    expect(screen.getByText('chat:actions.unlike')).toBeOnTheScreen();
    expect(screen.queryByText('chat:actions.like')).toBeNull();
  });

  it('vale anche per una foto, anche mia', async () => {
    await open(message({ kind: 'photo', text: null, isMine: true }));
    expect(screen.getByText('chat:actions.like')).toBeOnTheScreen();
    expect(screen.queryByText('chat:actions.copyText')).toBeNull();
  });
});

describe('MessageActionsSheet: Elimina', () => {
  it('sul mio messaggio "Elimina" chiede conferma e poi lo cancella', async () => {
    const onDelete = jest.fn();
    const onClose = jest.fn();
    await open(message({ isMine: true, userId: 'me' }), jest.fn(), onClose, jest.fn(), onDelete);
    await fireEvent.press(screen.getByText('chat:actions.delete'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'ui:messageDelete.confirm' }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('sul messaggio di un altro non c’è "Elimina"', async () => {
    await open(message());
    expect(screen.queryByText('chat:actions.delete')).toBeNull();
  });
});
