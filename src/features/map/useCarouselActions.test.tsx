import { act, renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import type { CarouselCategory, CarouselItem } from './domain/carousel';
import { useCarouselActions } from './useCarouselActions';
import { OPEN_DELAY_MS } from './useVenueFocus';

const CATEGORIES: CarouselCategory[] = ['own', 'sponsored', 'friends', 'busiest', 'recommended'];
const POINT = { lat: 45.47, lng: 9.2 };

const card = (category: CarouselCategory, point: CarouselItem['point'] = POINT): CarouselItem => ({
  category,
  venueId: `v-${category}`,
  name: category,
  kind: 'club',
  point,
  band: null,
  photoUrl: null,
});

async function setup() {
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const onOpenVenue = jest.fn();
  const view = await renderHook(() => useCarouselActions([], onOpenVenue));
  return { ...view, onOpenVenue };
}

const advance = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

describe('useCarouselActions', () => {
  beforeEach(() =>
    jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'] }),
  );
  afterEach(() => jest.useRealTimers());

  it.each(CATEGORIES)(
    'tap sulla card %s: la mappa va sul locale con l’anello, poi dopo il ritardo apre il dettaglio',
    async (category) => {
      const { result, onOpenVenue } = await setup();
      await act(async () => result.current.openCard(card(category)));
      expect(result.current.focus).toMatchObject({ point: POINT, animated: true });
      expect(result.current.highlight).toMatchObject({ venueId: `v-${category}`, animated: true });
      expect(onOpenVenue).not.toHaveBeenCalled();
      await advance(OPEN_DELAY_MS);
      expect(onOpenVenue).toHaveBeenCalledTimes(1);
      expect(onOpenVenue).toHaveBeenCalledWith(`v-${category}`);
    },
  );

  it.each(CATEGORIES)(
    'la card %s senza coordinate (né dalla mappa né dalla card) apre subito il dettaglio',
    async (category) => {
      const { result, onOpenVenue } = await setup();
      await act(async () => result.current.openCard(card(category, null)));
      expect(onOpenVenue).toHaveBeenCalledWith(`v-${category}`);
      expect(result.current.focus).toBeUndefined();
      expect(result.current.highlight).toBeNull();
    },
  );

  it('l’ultimo tap vince: un secondo tap prima dell’apertura apre solo il secondo locale', async () => {
    const { result, onOpenVenue } = await setup();
    await act(async () => result.current.openCard(card('own')));
    await advance(400);
    await act(async () => result.current.openCard(card('friends')));
    await advance(OPEN_DELAY_MS);
    expect(onOpenVenue).toHaveBeenCalledTimes(1);
    expect(onOpenVenue).toHaveBeenCalledWith('v-friends');
  });

  it.each(CATEGORIES)(
    'la card %s che si ferma al centro del carosello mostra il locale senza aprirlo',
    async (category) => {
      const { result, onOpenVenue } = await setup();
      await act(async () => result.current.previewCard(card(category)));
      expect(result.current.focus?.point).toEqual(POINT);
      expect(result.current.highlight?.venueId).toBe(`v-${category}`);
      await advance(OPEN_DELAY_MS * 3);
      expect(onOpenVenue).not.toHaveBeenCalled();
    },
  );

  it('allo smontaggio pulisce il timer: nessuna apertura', async () => {
    const { result, onOpenVenue, unmount } = await setup();
    await act(async () => result.current.openCard(card('recommended')));
    await unmount();
    await advance(OPEN_DELAY_MS * 2);
    expect(onOpenVenue).not.toHaveBeenCalled();
  });
});
