import { render, screen } from '@testing-library/react-native';

import { TextPostPanel } from './TextPostPanel';

describe('TextPostPanel', () => {
  it('mostra il testo del post al posto della foto', async () => {
    await render(<TextPostPanel text="Che serata!" minHeight={210} />);
    expect(screen.getByTestId('text-post-panel')).toBeOnTheScreen();
    expect(screen.getByText('Che serata!')).toBeOnTheScreen();
  });

  it('non disegna mai il segnaposto sfumato delle foto', async () => {
    await render(<TextPostPanel text="Solo testo" minHeight={420} />);
    expect(screen.queryByTestId('photo-placeholder', { includeHiddenElements: true })).toBeNull();
  });

  it('usa almeno l’altezza richiesta, così la pagina della storia non salta', async () => {
    await render(<TextPostPanel text="x" minHeight={420} />);
    expect(screen.getByTestId('text-post-panel')).toHaveStyle({ minHeight: 420 });
  });
});
