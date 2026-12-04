import { render, screen } from '@testing-library/react-native';

import { HeartBurst } from './HeartBurst';

describe('HeartBurst', () => {
  it('non mostra nulla finché non è scattato', async () => {
    await render(<HeartBurst count={0} />);
    expect(screen.queryByTestId('heart-burst')).toBeNull();
  });

  it('mostra il cuore quando il contatore parte e lo rimette in scena a ogni scatto', async () => {
    const { rerender } = await render(<HeartBurst count={1} />);
    expect(screen.getByTestId('heart-burst')).toBeOnTheScreen();
    await rerender(<HeartBurst count={2} />);
    expect(screen.getByTestId('heart-burst')).toBeOnTheScreen();
  });

  it('non intercetta i tocchi: la foto sotto resta toccabile', async () => {
    await render(<HeartBurst count={1} />);
    expect(screen.getByTestId('heart-burst').props.pointerEvents).toBe('none');
  });
});
