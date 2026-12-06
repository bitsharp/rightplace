import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/Text';
import { spacing } from '@/theme/tokens';

import type { BusiestVenue, MyDeclaration, RecommendedVenue } from '../api';
import type { LatLng } from '@/features/profile/domain/coarsen';

import type { FriendVenue, MapVenue } from '../domain/mapLayers';

import { BusiestTonightCard } from './BusiestTonightCard';
import { DeclarationPill } from './DeclarationPill';
import { FriendVenueList } from './FriendVenueList';
import { MapCards, type FeaturedCard } from './MapCards';

type Props = {
  loadFailed: boolean;
  friendVenues: FriendVenue[];
  avatarUrls: Record<string, string>;
  featured: FeaturedCard | null;
  you: LatLng | null;
  sponsored: MapVenue | null;
  recommended: RecommendedVenue | null;
  declaration: MyDeclaration | null;
  // "I più animati": empty hides the card.
  busiest: readonly BusiestVenue[];
  // Injected for tests.
  busiestNow?: Date;
  onOpenVenue: (venueId: string) => void;
  onOpenFriend?: (handle: string) => void;
  // A tap on a "più animati" card: show it on the map first, then open the detail.
  onSelectBusiest: (venueId: string) => void;
};

const MAX_HEIGHT = 230;

// Everything under the map: friends per venue (only when some friend declared tonight) and the cards.
export function MapBottomPanel(props: Props) {
  const { t } = useTranslation('map');
  const { loadFailed, onOpenVenue } = props;
  return (
    <ScrollView style={styles.panel} contentContainerStyle={styles.content}>
      {loadFailed ? (
        <Text variant="body13" color="textSecondary">
          {t('loadError')}
        </Text>
      ) : null}
      <FriendVenueList
        venues={props.friendVenues}
        urls={props.avatarUrls}
        onOpen={onOpenVenue}
        onOpenFriend={props.onOpenFriend}
      />
      <MapCards
        own={props.declaration}
        featured={props.featured}
        you={props.you}
        sponsored={props.sponsored}
        recommended={props.recommended}
        onOpen={onOpenVenue}
      />
      <BusiestTonightCard
        venues={props.busiest}
        now={props.busiestNow}
        onOpen={props.onSelectBusiest}
      />
      <DeclarationPill declaration={props.declaration} onPress={onOpenVenue} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  panel: { flexGrow: 0, maxHeight: MAX_HEIGHT },
  content: { gap: spacing.sm, padding: spacing.lg },
});
