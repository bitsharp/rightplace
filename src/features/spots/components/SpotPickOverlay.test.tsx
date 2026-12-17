import { fireEvent, render, screen } from '@testing-library/react-native';

import { SpotPickOverlay } from './SpotPickOverlay';

const props = () => ({
  bottomInset: 120,
  cardBottom: 90,
  onConfirm: jest.fn(),
  onCancel: jest.fn(),
});

describe('SpotPickOverlay', () => {
  it('mostra il mirino al centro della mappa visibile e il suggerimento', async () => {
    await render(<SpotPickOverlay {...props()} />);
    expect(screen.getByTestId('spot-pick-pin')).toBeOnTheScreen();
    expect(screen.getByTestId('spot-pick-centre')).toHaveStyle({ paddingBottom: 120 });
    expect(screen.getByText('spots:pick.hint')).toBeOnTheScreen();
    expect(screen.getByTestId('spot-pick-card')).toHaveStyle({ bottom: 90 });
  });

  it('il mirino non blocca il trascinamento della mappa', async () => {
    await render(<SpotPickOverlay {...props()} />);
    expect(screen.getByTestId('spot-pick-centre').props.pointerEvents).toBe('none');
  });

  it('"Crea qui" conferma il punto', async () => {
    const p = props();
    await render(<SpotPickOverlay {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:pick.confirm' }));
    expect(p.onConfirm).toHaveBeenCalledTimes(1);
    expect(p.onCancel).not.toHaveBeenCalled();
  });

  it('"Annulla" esce dalla scelta del punto', async () => {
    const p = props();
    await render(<SpotPickOverlay {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:pick.cancel' }));
    expect(p.onCancel).toHaveBeenCalledTimes(1);
  });
});
