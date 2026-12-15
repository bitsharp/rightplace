import { fireEvent, render, screen } from '@testing-library/react-native';

import { DeleteMessageConfirm } from './DeleteMessageConfirm';

describe('DeleteMessageConfirm', () => {
  it('spiega che il messaggio sparisce per tutti e conferma con Elimina', async () => {
    const onConfirm = jest.fn();
    await render(<DeleteMessageConfirm onConfirm={onConfirm} onCancel={jest.fn()} />);
    expect(screen.getByText('ui:messageDelete.body')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'ui:messageDelete.confirm' }));
    expect(onConfirm).toHaveBeenCalled();
  });

  it('Annulla non cancella', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await render(<DeleteMessageConfirm onConfirm={onConfirm} onCancel={onCancel} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:messageDelete.cancel' }));
    expect(onCancel).toHaveBeenCalled();
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
