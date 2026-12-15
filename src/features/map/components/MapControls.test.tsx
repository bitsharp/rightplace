import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { MapControls } from './MapControls';

const handlers = () => ({
  onOpenFilters: jest.fn(),
  onToggleLegend: jest.fn(),
  onLocate: jest.fn(),
});

describe('MapControls', () => {
  it('ha tre bottoni rotondi di 52 in colonna: filtri, legenda, posizione', async () => {
    await render(<MapControls {...handlers()} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((button) => button.props.accessibilityLabel)).toEqual([
      'map:header.filters',
      'map:legend.show',
      'map:locate',
    ]);
    for (const button of buttons) {
      expect(StyleSheet.flatten(button.props.style)).toMatchObject({
        width: 52,
        height: 52,
        borderRadius: 999,
      });
    }
  });

  it('le icone sono grandi (26), più leggibili sulla mappa', async () => {
    await render(<MapControls {...handlers()} />);
    const hidden = { includeHiddenElements: true };
    for (const name of ['filters', 'info', 'locate']) {
      expect(screen.getByTestId(`icon-${name}`, hidden).props.width).toBe(26);
    }
  });

  it('i bottoni stanno nello stesso contenitore, in colonna', async () => {
    await render(<MapControls {...handlers()} />);
    const column = screen.getByTestId('map-controls');
    expect(StyleSheet.flatten(column.props.style)).toMatchObject({ gap: 8 });
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });

  it('ogni bottone chiama il proprio handler', async () => {
    const h = handlers();
    await render(<MapControls {...h} />);
    await fireEvent.press(screen.getByRole('button', { name: 'map:header.filters' }));
    await fireEvent.press(screen.getByRole('button', { name: 'map:legend.show' }));
    await fireEvent.press(screen.getByRole('button', { name: 'map:locate' }));
    expect(h.onOpenFilters).toHaveBeenCalledTimes(1);
    expect(h.onToggleLegend).toHaveBeenCalledTimes(1);
    expect(h.onLocate).toHaveBeenCalledTimes(1);
  });

  it('il bottone legenda ha l’icona info e, a legenda aperta, diventa "nascondi"', async () => {
    const h = handlers();
    await render(<MapControls {...h} legendShown />);
    expect(screen.getByTestId('icon-info', { includeHiddenElements: true })).toBeOnTheScreen();
    expect(screen.queryByTestId('icon-expand', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByRole('button', { name: 'map:legend.show' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'map:legend.hide' }));
    expect(h.onToggleLegend).toHaveBeenCalledTimes(1);
  });
});
