import { fireEvent, render, screen } from '@testing-library/react-native';

import { VenueCoverPhoto } from './VenueCoverPhoto';

const PHOTO = 'https://lh3.googleusercontent.com/p/abc=w800';
const POSTER = 'https://images.xceed.me/poster.jpg';
const poster = { uri: POSTER, title: 'Techno Night' };

describe('copertina con la locandina Xceed della serata', () => {
  it('la locandina è la prima foto, la foto del locale segue da scorrere', async () => {
    await render(<VenueCoverPhoto photoUrl={PHOTO} kind="club" poster={poster} />);
    const pages = screen.getAllByTestId(/^venue-cover-page-/);
    expect(pages.map((page) => page.props.testID)).toEqual([
      'venue-cover-page-poster',
      'venue-cover-page-photo',
    ]);
    expect(screen.getByText('venue:xceed.posterCaption')).toBeOnTheScreen();
    expect(screen.getByText('venue:cover.caption')).toBeOnTheScreen();
    expect(screen.getAllByTestId('venue-cover-dot')).toHaveLength(2);
  });

  it('la locandina si vede tutta, senza tagli', async () => {
    await render(<VenueCoverPhoto photoUrl={PHOTO} kind="club" poster={poster} />);
    expect(screen.getByTestId('venue-cover-image-poster').props.contentFit).toBe('contain');
  });

  it('senza foto del locale resta solo la locandina, senza puntini', async () => {
    await render(<VenueCoverPhoto photoUrl={null} kind="club" poster={poster} />);
    expect(screen.getAllByTestId(/^venue-cover-page-/)).toHaveLength(1);
    expect(screen.queryByTestId('venue-cover-dot')).toBeNull();
  });

  it('una locandina che non si carica sparisce e torna la copertina del locale', async () => {
    await render(<VenueCoverPhoto photoUrl={PHOTO} kind="club" poster={poster} />);
    await fireEvent(screen.getByTestId('venue-cover-image-poster'), 'error', {
      nativeEvent: { error: 'boom' },
    });
    expect(screen.queryByTestId('venue-cover-page-poster')).toBeNull();
    expect(screen.getByTestId('venue-cover-image').props.source).toEqual([{ uri: PHOTO }]);
  });

  it('il tocco apre il visualizzatore su quella foto', async () => {
    await render(<VenueCoverPhoto photoUrl={PHOTO} kind="club" poster={poster} />);
    await fireEvent.press(screen.getByTestId('venue-cover-page-photo'));
    expect(screen.getByTestId('photo-viewer-modal').props.visible).toBe(true);
  });
});
