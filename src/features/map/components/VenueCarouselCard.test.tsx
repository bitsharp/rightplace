import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions, StyleSheet } from 'react-native';

import type { CarouselItem } from '../domain/carousel';

import { CARD_HEIGHT, cardWidth, VenueCarouselCard } from './VenueCarouselCard';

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
    ['recommended', 'map:cards.recommended.label', { reason: 'hot' }],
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

  it.each([
    [{ startsAt: '21:00', endsAt: '02:00' }, 'spots:hours.range({"start":"21:00","end":"02:00"})'],
    [{ startsAt: '21:00', endsAt: null }, 'spots:hours.from({"start":"21:00"})'],
    [{ startsAt: null, endsAt: '02:00' }, 'spots:hours.until({"end":"02:00"})'],
  ])('scrive gli orari scelti da chi ha creato la serata: %j', async (hours, text) => {
    await render(<VenueCarouselCard {...props} item={item({ category: 'own', hours })} />);
    expect(screen.getByText(text)).toBeOnTheScreen();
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

  it('uno spot con la foto banner la mostra nella card (Miro, dic 2026)', async () => {
    await render(
      <VenueCarouselCard
        {...props}
        bannerUrl="https://signed.test/s1"
        item={item({ kind: 'spot' })}
      />,
    );
    expect(screen.getByTestId('carousel-photo').props.source).toEqual([
      { uri: 'https://signed.test/s1' },
    ]);
    expect(screen.getByLabelText('venue:cover.banner')).toBeOnTheScreen();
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

  describe('stessa dimensione per tutte', () => {
    const size = (name: string) => {
      const style = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
      return { width: style.width, height: style.height };
    };
    const longName = 'Il nome lunghissimo di un locale che non ci sta mai nella riga della card';

    it('tutte le categorie hanno la stessa larghezza e la stessa altezza', async () => {
      const sizes: unknown[] = [];
      for (const [category, label, extra] of cases) {
        const { unmount } = await render(
          <VenueCarouselCard {...props} item={item({ category, ...extra })} />,
        );
        const name = category === 'own' ? /map:cards.own.a11y/ : `${label}, Tocqueville 13`;
        const style = StyleSheet.flatten(screen.getByRole('button', { name }).props.style);
        sizes.push({ width: style.width, height: style.height });
        await unmount();
      }
      const expected = { width: cardWidth(Dimensions.get('window').width), height: CARD_HEIGHT };
      expect(sizes).toEqual(cases.map(() => expected));
    });

    it('un nome lungo e il dettaglio lungo restano su una riga con i puntini e non allargano la card', async () => {
      await render(
        <VenueCarouselCard
          {...props}
          item={item({
            category: 'friends',
            name: longName,
            handles: ['una.persona.con.un.handle.molto.lungo', 'altro.amico.lungo'],
            friendIds: ['u1', 'u2'],
          })}
        />,
      );
      expect(screen.getByText(longName).props.numberOfLines).toBe(1);
      expect(screen.getByText(/ui:friendsGoing/).props.numberOfLines).toBe(1);
      expect(size(`map:cards.friends.label, ${longName}`)).toEqual({
        width: cardWidth(Dimensions.get('window').width),
        height: CARD_HEIGHT,
      });
    });

    it('l’etichetta mono e il tipo stanno su una riga e la riga del tipo non va a capo', async () => {
      await render(
        <VenueCarouselCard
          {...props}
          item={item({ category: 'recommended', reason: 'history', band: null })}
        />,
      );
      expect(screen.getByText('map:cards.recommended.label').props.numberOfLines).toBe(1);
      const chip = screen.getByText('venues:kind.club');
      expect(chip.props.numberOfLines).toBe(1);
      const meta = StyleSheet.flatten(chip.parent?.parent?.props.style);
      expect(meta.flexWrap).not.toBe('wrap');
    });

    it('con testi lunghissimi e font grandi il contenuto sta nell’altezza della card', async () => {
      await render(
        <VenueCarouselCard
          {...props}
          you={{ lat: 45.4641, lng: 9.1919 }}
          item={item({ name: longName, category: 'recommended', reason: 'history', band: null })}
        />,
      );
      const line = (node: ReturnType<typeof screen.getByText>) => {
        const style = StyleSheet.flatten(node.props.style);
        const scale = node.props.maxFontSizeMultiplier ?? 1;
        return { height: (style.lineHeight ?? 0) * scale, lines: node.props.numberOfLines };
      };
      const rows = [
        line(screen.getByText('map:cards.recommended.label')),
        line(screen.getByText(longName)),
        line(screen.getByText('map:cards.history')),
        line(screen.getByText('venues:kind.club')),
      ];
      expect(rows.every((row) => row.lines === 1 && row.height > 0)).toBe(true);
      const card = StyleSheet.flatten(screen.getByRole('button').props.style);
      const texts = StyleSheet.flatten(screen.getByText(longName).parent?.props.style);
      const chipBox = 2 + 2 * 2; // border + vertical padding of the type chip
      const content =
        rows.reduce((sum, row) => sum + row.height, 0) + chipBox + 3 * (texts.gap ?? 0);
      const inner = CARD_HEIGHT - 2 * (card.padding ?? 0) - 2 * (card.borderWidth ?? 0);
      expect(content).toBeLessThanOrEqual(inner);
    });

    it('il testo sta in una colonna che si restringe (minWidth 0) accanto alla copertina quadrata', async () => {
      await render(<VenueCarouselCard {...props} item={item()} />);
      const cover = StyleSheet.flatten(screen.getByTestId('venue-cover-art').parent?.props.style);
      expect(cover.width).toBe(cover.height);
      const texts = StyleSheet.flatten(screen.getByText('Tocqueville 13').parent?.props.style);
      expect(texts).toMatchObject({ minWidth: 0, justifyContent: 'center' });
      expect(cover.height).toBeLessThanOrEqual(CARD_HEIGHT);
    });
  });

  describe('distanza', () => {
    const you = { lat: 45.4641, lng: 9.1919 };

    it('con la posizione attiva e il locale vicino scrive la distanza arrotondata ai 500 m', async () => {
      await render(
        <VenueCarouselCard
          {...props}
          you={you}
          item={item({ point: { lat: 45.4531, lng: 9.1773 } })}
        />,
      );
      expect(screen.getByText(/map:card\.distance\(\{"km":"1[.,]5"\}\)/)).toBeOnTheScreen();
    });

    it('con la posizione spenta non scrive nessuna distanza', async () => {
      await render(<VenueCarouselCard {...props} item={item()} />);
      expect(screen.queryByText(/map:card.distance/)).toBeNull();
    });

    it('oltre 50 km (mappa su un’altra città) non scrive nessuna distanza', async () => {
      await render(
        <VenueCarouselCard
          {...props}
          you={you}
          item={item({ point: { lat: 28.1235, lng: -15.4134 } })}
        />,
      );
      expect(screen.queryByText(/map:card.distance/)).toBeNull();
    });

    it('senza coordinate del locale non scrive nessuna distanza', async () => {
      await render(<VenueCarouselCard {...props} you={you} item={item({ point: null })} />);
      expect(screen.queryByText(/map:card.distance/)).toBeNull();
    });
  });
});
