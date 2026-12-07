import { fireEvent, render, screen } from '@testing-library/react-native';

import type { CarouselItem } from '../domain/carousel';

import { VenueCarouselCard } from './VenueCarouselCard';

const item = (overrides: Partial<CarouselItem> = {}): CarouselItem => ({
  category: 'busiest',
  venueId: 'v1',
  name: 'Tocqueville 13',
  kind: 'club',
  point: { lat: 45.4642, lng: 9.19 },
  band: '20–30',
  photoUrl: null,
  ...overrides,
});

const props = { photoUrl: null, you: null, urls: {}, onPress: jest.fn() };

describe('VenueCarouselCard', () => {
  const cases: [CarouselItem['category'], string, Partial<CarouselItem>][] = [
    ['own', 'map:cards.own.label', { intent: 'going' }],
    ['sponsored', 'ui:labels.sponsored', {}],
    ['friends', 'map:cards.friends.label', { handles: ['volpe.viola'], friendIds: ['u1'] }],
    ['busiest', 'map:cards.busiest.label', {}],
    ['recommended', 'ui:labels.recommended', { reason: 'hot' }],
  ];
  it.each(cases)(
    'la card %s scrive la sua etichetta di categoria',
    async (category, label, extra) => {
      await render(<VenueCarouselCard {...props} item={item({ category, ...extra })} />);
      expect(screen.getByText(label)).toBeOnTheScreen();
      expect(screen.getByText('Tocqueville 13')).toBeOnTheScreen();
    },
  );

  it('scrive la fascia e mai un numero esatto, con il tipo del locale', async () => {
    await render(<VenueCarouselCard {...props} item={item()} />);
    expect(screen.getByText('20–30 ui:people')).toBeOnTheScreen();
    expect(screen.getByText('venues:kind.club')).toBeOnTheScreen();
  });

  it('sotto la soglia scrive "pochi" tradotto, senza cifre', async () => {
    await render(<VenueCarouselCard {...props} item={item({ band: 'pochi', name: 'Piccolo' })} />);
    expect(screen.getByText('ui:band.few')).toBeOnTheScreen();
    expect(screen.queryByText(/\d/)).toBeNull();
  });

  it('la mia serata dice se ci vado o forse', async () => {
    await render(
      <VenueCarouselCard {...props} item={item({ category: 'own', intent: 'maybe' })} />,
    );
    expect(screen.getByText('map:own.maybe')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /map:cards.own.a11y/ })).toBeOnTheScreen();
  });

  it('gli amici: volti e "N amici · @handle", senza fascia', async () => {
    await render(
      <VenueCarouselCard
        {...props}
        item={item({
          category: 'friends',
          band: null,
          handles: ['volpe.viola', 'orso.grigio'],
          friendIds: ['u1', 'u2'],
        })}
      />,
    );
    expect(screen.getByTestId('friend-faces')).toBeOnTheScreen();
    expect(
      screen.getByText('ui:friendsGoing({"count":2}) · @volpe.viola, @orso.grigio'),
    ).toBeOnTheScreen();
  });

  it('il consigliato scrive il motivo', async () => {
    await render(
      <VenueCarouselCard
        {...props}
        item={item({ category: 'recommended', band: null, reason: 'history' })}
      />,
    );
    expect(screen.getByText('map:cards.history')).toBeOnTheScreen();
  });

  it('mostra la foto di copertina quando c’è, altrimenti il segnaposto illustrato', async () => {
    const { rerender } = await render(<VenueCarouselCard {...props} item={item()} />);
    expect(screen.getByTestId('venue-cover-art')).toBeOnTheScreen();
    await rerender(
      <VenueCarouselCard {...props} photoUrl="https://img.test/a.jpg" item={item()} />,
    );
    expect(screen.getByTestId('carousel-photo')).toBeOnTheScreen();
  });

  it('il tap passa la card a onPress', async () => {
    const onPress = jest.fn();
    const shown = item();
    await render(<VenueCarouselCard {...props} item={shown} onPress={onPress} />);
    await fireEvent.press(
      screen.getByRole('button', { name: 'map:cards.busiest.label, Tocqueville 13' }),
    );
    expect(onPress).toHaveBeenCalledWith(shown);
  });
});
