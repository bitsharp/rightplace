import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/Text';
import type { Band } from '@/features/nights/domain/band';
import { TourAnchor } from '@/features/tour/components/TourAnchor';
import { TourOverlay } from '@/features/tour/components/TourOverlay';
import { XceedNightCard } from '@/features/xceed/components/XceedNightCard';
import { useVenueXceedNight } from '@/features/xceed/hooks';
import { colors, spacing } from '@/theme/tokens';

import { AttendanceTiles } from '../components/AttendanceTiles';
import { DeclarationSheet } from '../components/DeclarationSheet';
import { FriendsStrip } from '../components/FriendsStrip';
import { GoToChatButton } from '../components/GoToChatButton';
import { GettingThere } from '../components/GettingThere';
import { ReportSpot } from '../components/ReportSpot';
import { VenueDeclareActions } from '../components/VenueDeclareActions';
import { VenueCoverPhoto } from '../components/VenueCoverPhoto';
import { VenueHeader } from '../components/VenueHeader';
import { VenueTopBar } from '../components/VenueTopBar';
import { VenueWebsite } from '../components/VenueWebsite';
import { WhoIsGoing } from '../components/WhoIsGoing';
import { useVenueScreen } from '../useVenueScreen';
import { useVibeEvent } from '../vibe/useVibeEvent';
import { VibeEventCard } from '../vibe/VibeEventCard';

export function VenueScreen({ venueId, xceedId }: { venueId: string; xceedId?: string }) {
  const { t } = useTranslation('venue');
  const screen = useVenueScreen(venueId);
  const { venue } = screen;
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.pad}>
          <VenueTopBar onBack={screen.goBack} />
          {screen.loadFailed ? <EmptyState message={t('loadError')} /> : null}
        </View>
        {venue ? <VenueBody screen={screen} xceedId={xceedId} /> : null}
      </ScrollView>
      {venue ? (
        <>
          <DeclarationSheet
            visible={screen.sheetOpen}
            onClose={screen.closeSheet}
            target={{ kind: 'night', id: venue.venueId }}
            venue={{
              id: venue.venueId,
              name: venue.name,
              timezone: venue.timezone,
              goingBand: bandOrDefault(screen.bands?.goingBand, screen.isSpot),
              maybeBand: bandOrDefault(screen.bands?.maybeBand, screen.isSpot),
            }}
            state={screen.declaration}
            night={{
              photoUrl: venue.photoUrl,
              kind: venue.kind,
              address: screen.shownAddress,
              status: screen.status,
              links: screen.links,
              onOpenLink: screen.openLink,
              friends: screen.friends,
              urls: screen.avatarUrls,
              myHandle: screen.myHandle,
              onOpenFriend: screen.openFriend,
            }}
          />
        </>
      ) : null}
      <TourOverlay screen="venue" />
    </SafeAreaView>
  );
}

type Screen = ReturnType<typeof useVenueScreen>;
type BodyProps = { screen: Screen; xceedId?: string };

// Until the answer arrives a venue honestly reads "pochi"; a spot reads nothing (it has no such number).
function bandOrDefault(band: Band | null | undefined, isSpot: boolean): Band | null {
  if (band) return band;
  return isSpot ? null : 'pochi';
}

function Bands({ screen }: { screen: Screen }) {
  const { t } = useTranslation('venue');
  const going = bandOrDefault(screen.bands?.goingBand, screen.isSpot);
  const maybe = bandOrDefault(screen.bands?.maybeBand, screen.isSpot);
  if (going && maybe) {
    return (
      <TourAnchor id="venue.bands">
        <AttendanceTiles going={going} maybe={maybe} />
      </TourAnchor>
    );
  }
  // Below k = 3 a spot shows no number, not even "pochi": only that someone declared it.
  return screen.bands ? (
    <Text variant="body13" color="textSecondary">
      {t('spot.belowK')}
    </Text>
  ) : null;
}

// Miro, Dec 2026: the type of night and its photo from Vibe Events, behind a switch (see useVibeEvent).
function VibeNight({ venueId, isSpot }: { venueId: string; isSpot: boolean }) {
  const { data } = useVibeEvent(venueId, isSpot);
  return <VibeEventCard event={data} />;
}

function VenueBody({ screen, xceedId }: BodyProps) {
  const { venue } = screen;
  const timeZone = venue?.timezone ?? 'Europe/Rome';
  // Luca, Dec 20: tonight's Xceed night (or the one chosen) brings its poster first and its details.
  const night = useVenueXceedNight(venue?.venueId ?? '', xceedId, timeZone);
  if (!venue) return null;
  return (
    <>
      <VenueCoverPhoto
        photoUrl={venue.photoUrl}
        bannerUrl={screen.bannerUrl}
        kind={venue.kind}
        poster={night?.imageUrl ? { uri: night.imageUrl, title: night.title } : null}
      />
      <View style={[styles.pad, styles.body]}>
        <VenueHeader
          detail={venue}
          status={screen.status}
          distanceKm={screen.distanceKm}
          onShowOnMap={screen.showOnMap}
        />
        <Bands screen={screen} />
        <XceedNightCard event={night} timeZone={timeZone} />
        <VibeNight venueId={venue.venueId} isSpot={screen.isSpot} />
        <FriendsStrip
          friends={screen.friends}
          urls={screen.avatarUrls}
          onSeeAll={screen.openFriends}
          onOpenFriend={screen.openFriend}
        />
        <GoToChatButton status={screen.chatStatus} onPress={screen.openChat} />
        <TourAnchor id="venue.declare">
          <VenueDeclareActions
            target={{ kind: 'night', id: venue.venueId }}
            venue={{ id: venue.venueId, name: venue.name }}
            state={screen.declaration}
            onOpenOptions={screen.openSheet}
          />
        </TourAnchor>
        <WhoIsGoing
          segment={screen.segment}
          onSegment={screen.setSegment}
          view={screen.statsView}
        />
        <VenueWebsite url={venue.websiteUri} />
        <GettingThere
          venueName={venue.name}
          cityName={venue.cityName}
          taxiNumber={venue.taxiNumber}
          direction={screen.direction}
          onDirection={screen.setDirection}
          links={screen.links}
          onOpen={screen.openLink}
        />
        {screen.isUserSpot ? <ReportSpot venueId={venue.venueId} /> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  // The cover is full width: only the sections around it are padded.
  content: { paddingTop: spacing.xl, paddingBottom: spacing.xl, gap: spacing.lg },
  pad: { paddingHorizontal: spacing.xl, gap: spacing.lg },
  body: { gap: spacing.xxl },
});
