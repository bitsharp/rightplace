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

async function open(target: ChatMessage, onToggleLike = jest.fn(), onClose = jest.fn()) {
  const { Wrapper } = createQueryWrapper();
  await render(
    <MessageActionsSheet
      message={target}
      onClose={onClose}
      onDone={jest.fn()}
      onToggleLike={onToggleLike}
    />,
    { wrapper: Wrapper },
  );
  return { onToggleLike, onClose };
}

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
