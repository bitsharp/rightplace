import { useCallback } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, type NativeScrollEvent } from 'react-native';

import { useVenueDetail } from '@/features/venue/hooks';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { spacing } from '@/theme/tokens';

import type { CarouselItem } from '../domain/carousel';

import { CARD_GAP, cardWidth, VenueCarouselCard } from './VenueCarouselCard';

type Props = {
  items: readonly CarouselItem[];
  you: LatLng | null;
  urls: Record<string, string>;
  // A tap on a card.
  onOpen: (item: CarouselItem) => void;
  // A card stopped in the first position: the map moves to its venue, nothing opens.
  onSettle: (item: CarouselItem) => void;
};

// The cover photo is catalog data (cached for an hour); only the cards that are drawn ask for it.
function CardWithCover(props: Omit<Parameters<typeof VenueCarouselCard>[0], 'photoUrl'>) {
  const needsCover = props.item.photoUrl === null;
  const detail = useVenueDetail(props.item.venueId, needsCover);
  return <VenueCarouselCard {...props} photoUrl={detail.data?.photoUrl ?? null} />;
}

// Cards over the bottom of the map: one at a time snaps in place and the next one peeks in from the right.
export function VenueCarousel({ items, you, urls, onOpen, onSettle }: Props) {
  const { width } = useWindowDimensions();
  const step = cardWidth(width) + CARD_GAP;
  const settle = useCallback(
    ({ contentOffset }: NativeScrollEvent) => {
      const index = Math.min(items.length - 1, Math.max(0, Math.round(contentOffset.x / step)));
      const reached = items[index];
      if (reached) onSettle(reached);
    },
    [items, step, onSettle],
  );
  if (items.length === 0) return null;
  return (
    <FlatList
      testID="venue-carousel"
      horizontal
      data={items}
      keyExtractor={(item) => item.venueId}
      showsHorizontalScrollIndicator={false}
      snapToInterval={step}
      snapToAlignment="start"
      decelerationRate="fast"
      onMomentumScrollEnd={(event) => settle(event.nativeEvent)}
      contentContainerStyle={styles.content}
      renderItem={({ item }) => (
        <CardWithCover item={item} you={you} urls={urls} onPress={onOpen} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: CARD_GAP, paddingHorizontal: spacing.lg },
});
