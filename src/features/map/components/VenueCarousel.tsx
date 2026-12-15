import { FlatList, StyleSheet, useWindowDimensions } from 'react-native';

import { useSpotBannerUrl } from '@/features/spots/banner/hooks';
import { useVenueDetail } from '@/features/venue/hooks';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { spacing } from '@/theme/tokens';

import type { CarouselItem } from '../domain/carousel';

import { CARD_GAP, cardWidth, VenueCarouselCard } from './VenueCarouselCard';

type Props = {
  items: readonly CarouselItem[];
  you: LatLng | null;
  urls: Record<string, string>;
  // A tap on a card: the only thing that moves the map; scrolling never does.
  onOpen: (item: CarouselItem) => void;
};

// The cover photo is catalog data (cached for an hour); only the cards that are drawn ask for it. A spot has
// no catalog photo: its banner (if any, and only if I may see the spot) comes signed from the server.
function CardWithCover(
  props: Omit<Parameters<typeof VenueCarouselCard>[0], 'photoUrl' | 'bannerUrl'>,
) {
  const isSpot = props.item.kind === 'spot';
  const needsCover = props.item.photoUrl === null && !isSpot;
  const detail = useVenueDetail(props.item.venueId, needsCover);
  const banner = useSpotBannerUrl(isSpot ? props.item.venueId : undefined);
  return (
    <VenueCarouselCard
      {...props}
      photoUrl={detail.data?.photoUrl ?? null}
      bannerUrl={banner.data ?? null}
    />
  );
}

// Cards over the bottom of the map: one at a time snaps in place and the next one peeks in from the right.
export function VenueCarousel({ items, you, urls, onOpen }: Props) {
  const { width } = useWindowDimensions();
  const step = cardWidth(width) + CARD_GAP;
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
