import { fireEvent, render, screen } from '@testing-library/react-native';

import { VenueCoverPhoto } from './VenueCoverPhoto';

const URL_OK = 'https://lh3.googleusercontent.com/p/abc=w800';

describe('VenueCoverPhoto', () => {
  it('senza foto mostra il segnaposto del tipo di locale, senza didascalia', async () => {
    await render(<VenueCoverPhoto photoUrl={null} kind="club" />);
    expect(screen.getByTestId('venue-hero')).toBeOnTheScreen();
    expect(screen.getByTestId('venue-cover-art')).toBeOnTheScreen();
    expect(screen.queryByTestId('venue-cover-photo')).toBeNull();
    expect(screen.queryByText('venue:cover.caption')).toBeNull();
  });

  it('mostra la foto a tutta larghezza con la sfumatura e la didascalia "Foto da Google Maps"', async () => {
    await render(<VenueCoverPhoto photoUrl={URL_OK} kind="club" />);
    expect(screen.getByTestId('venue-cover-image').props.source).toEqual([{ uri: URL_OK }]);
    expect(screen.getByTestId('venue-hero').props.style).toMatchObject({ width: '100%' });
    expect(screen.getByTestId('venue-hero-fade')).toBeOnTheScreen();
    expect(screen.getByText('venue:cover.caption')).toBeOnTheScreen();
  });

  it('è una copertina pubblica: cache in memoria e su disco', async () => {
    await render(<VenueCoverPhoto photoUrl={URL_OK} kind="club" />);
    expect(screen.getByTestId('venue-cover-image').props.cachePolicy).toBe('memory-disk');
    expect(screen.getByTestId('venue-cover-image').props.contentFit).toBe('cover');
  });

  it('un errore di caricamento torna al segnaposto del tipo e nasconde la didascalia', async () => {
    await render(<VenueCoverPhoto photoUrl={URL_OK} kind="club" />);
    await fireEvent(screen.getByTestId('venue-cover-image'), 'error', {
      nativeEvent: { error: 'boom' },
    });
    expect(screen.queryByTestId('venue-cover-photo')).toBeNull();
    expect(screen.queryByText('venue:cover.caption')).toBeNull();
    expect(screen.getByTestId('venue-cover-art')).toBeOnTheScreen();
  });

  it('il tocco apre il visualizzatore con quella sola foto', async () => {
    await render(<VenueCoverPhoto photoUrl={URL_OK} kind="club" />);
    expect(screen.queryByText(/ui:photoViewer.counter/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'venue:cover.open' }));
    expect(screen.getByText('ui:photoViewer.counter({"current":1,"total":1})')).toBeOnTheScreen();
  });

  it('il banner di una serata creata da un utente: niente didascalia Google e niente cache su disco', async () => {
    await render(
      <VenueCoverPhoto photoUrl={null} bannerUrl="https://signed.test/s1" kind="spot" />,
    );
    const image = screen.getByTestId('venue-cover-image');
    expect(image.props.source).toEqual([{ uri: 'https://signed.test/s1' }]);
    expect(image.props.cachePolicy).toBe('memory');
    expect(screen.queryByText('venue:cover.caption')).toBeNull();
  });
});
