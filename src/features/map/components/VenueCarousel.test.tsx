import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import type { CarouselItem } from '../domain/carousel';

import { cardWidth } from './VenueCarouselCard';
import { VenueCarousel } from './VenueCarousel';

const item = (venueId: string, category: CarouselItem['category'] = 'busiest'): CarouselItem => ({
  category,
  venueId,
  name: `Locale ${venueId}`,
  kind: 'club',
  point: { lat: 45.46, lng: 9.19 },
  band: '3–10',
  photoUrl: 'https://img.test/x.jpg',
});

const items = [item('a', 'own'), item('b'), item('c'), item('d')];
const WINDOW = Dimensions.get('window').width;
const STEP = cardWidth(WINDOW) + 8;

async function setup(list: readonly CarouselItem[] = items) {
  const handlers = { onOpen: jest.fn(), onSettle: jest.fn() };
  const { Wrapper } = createQueryWrapper();
  const view = await render(
    <Wrapper>
      <VenueCarousel items={list} you={null} urls={{}} {...handlers} />
    </Wrapper>,
  );
  return { view, ...handlers };
}

const settleAt = (index: number) =>
  fireEvent(screen.getByTestId('venue-carousel'), 'momentumScrollEnd', {
    nativeEvent: { contentOffset: { x: index * STEP } },
  });

describe('VenueCarousel', () => {
  it('senza card non disegna nulla', async () => {
    await setup([]);
    expect(screen.queryByTestId('venue-carousel')).toBeNull();
  });

  it('è una lista orizzontale con scatto per card, in ordine', async () => {
    await setup();
    const list = screen.getByTestId('venue-carousel');
    expect(list.props.horizontal).toBe(true);
    expect(list.props.snapToInterval).toBe(STEP);
    const names = screen.getAllByText(/^Locale /).map((node) => node.props.children);
    expect(names).toEqual(['Locale a', 'Locale b', 'Locale c', 'Locale d']);
  });

  it('la card successiva sbircia a destra: la card è più stretta dello schermo', () => {
    expect(cardWidth(WINDOW)).toBeLessThan(WINDOW - 32);
  });

  it('quando una card si ferma segnala quella card, senza aprire nulla', async () => {
    const { onSettle, onOpen } = await setup();
    await settleAt(2);
    expect(onSettle).toHaveBeenCalledWith(items[2]);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('fuori dai limiti la scelta resta sulla prima o sull’ultima card', async () => {
    const { onSettle } = await setup();
    await settleAt(9);
    expect(onSettle).toHaveBeenLastCalledWith(items[3]);
    await settleAt(-1);
    expect(onSettle).toHaveBeenLastCalledWith(items[0]);
  });

  it('il tap su una card chiama onOpen con quella card', async () => {
    const { onOpen } = await setup();
    await fireEvent.press(screen.getByRole('button', { name: 'map:cards.own.label, Locale a' }));
    expect(onOpen).toHaveBeenCalledWith(items[0]);
  });
});
