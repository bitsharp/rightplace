import { fireEvent, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { VibeEventCard } from './VibeEventCard';

const event = {
  title: 'Techno night',
  url: 'https://www.vibeevents.it/eventi/e1',
  category: 'Clubbing',
  vibe: 'Techno',
  imageUrl: 'https://cdn.vibeevents.it/e1.jpg',
  date: 'sabato 20 dicembre',
};

describe('VibeEventCard', () => {
  beforeEach(() => jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined));
  afterEach(() => jest.restoreAllMocks());

  it('senza serata non mostra nulla', async () => {
    await render(<VibeEventCard event={null} />);
    expect(screen.queryByText('venue:vibe.label')).toBeNull();
  });

  it('mostra tipo di serata, vibe, titolo, data, foto e la fonte', async () => {
    await render(<VibeEventCard event={event} />);
    expect(screen.getByText('venue:vibe.label')).toBeOnTheScreen();
    expect(screen.getByText('Clubbing')).toBeOnTheScreen();
    expect(screen.getByText('Techno')).toBeOnTheScreen();
    expect(screen.getByText('Techno night')).toBeOnTheScreen();
    expect(screen.getByText('sabato 20 dicembre')).toBeOnTheScreen();
    expect(screen.getByTestId('vibe-photo')).toBeOnTheScreen();
    expect(screen.getByText('venue:vibe.source')).toBeOnTheScreen();
  });

  it('senza foto specifica non mostra nessuna immagine', async () => {
    await render(<VibeEventCard event={{ ...event, imageUrl: null, vibe: null }} />);
    expect(screen.queryByTestId('vibe-photo')).toBeNull();
    expect(screen.queryByText('Techno')).toBeNull();
  });

  it('il tocco apre la pagina dell’evento su Vibe Events (va citata)', async () => {
    await render(<VibeEventCard event={event} />);
    await fireEvent.press(
      screen.getByRole('link', { name: 'venue:vibe.open({"title":"Techno night"})' }),
    );
    expect(Linking.openURL).toHaveBeenCalledWith('https://www.vibeevents.it/eventi/e1');
  });
});
