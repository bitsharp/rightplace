import { fireEvent, render, screen } from '@testing-library/react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import type { DmMessage } from '../domain/messages';
import { DmMessageActionsSheet } from './DmMessageActionsSheet';

const message = (overrides: Partial<DmMessage> = {}): DmMessage => ({
  id: 'd1',
  senderId: 'u2',
  isMine: false,
  text: 'ciao',
  createdAt: '2026-12-15T10:00:00Z',
  ...overrides,
});

async function open(target: DmMessage, onDelete = jest.fn(), onClose = jest.fn()) {
  const { Wrapper } = createQueryWrapper();
  await render(
    <DmMessageActionsSheet
      message={target}
      handle="volpe.viola"
      onClose={onClose}
      onDone={jest.fn()}
      onReply={jest.fn()}
      onDelete={onDelete}
    />,
    { wrapper: Wrapper },
  );
  return { onDelete, onClose };
}

describe('DmMessageActionsSheet: Elimina', () => {
  it('sul mio messaggio "Elimina" chiede conferma e poi lo cancella', async () => {
    const { onDelete, onClose } = await open(message({ isMine: true, senderId: 'me' }));
    await fireEvent.press(screen.getByText('dm:actions.delete'));
    expect(onDelete).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: 'ui:messageDelete.confirm' }));
    expect(onDelete).toHaveBeenCalledWith(expect.objectContaining({ id: 'd1' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('Annulla nella conferma non cancella', async () => {
    const { onDelete } = await open(message({ isMine: true }));
    await fireEvent.press(screen.getByText('dm:actions.delete'));
    await fireEvent.press(screen.getByRole('button', { name: 'ui:messageDelete.cancel' }));
    expect(onDelete).not.toHaveBeenCalled();
  });

  it('sul messaggio dell’altro non c’è "Elimina"', async () => {
    await open(message());
    expect(screen.queryByText('dm:actions.delete')).toBeNull();
  });
});
