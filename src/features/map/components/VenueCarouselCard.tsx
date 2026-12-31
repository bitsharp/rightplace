import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { FriendFaces } from '@/components/app/FriendFaces';
import { VenueCoverImage } from '@/components/app/VenueCoverImage';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel, type LabelTone } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { useBandLabel } from '@/components/ui/useBandLabel';
import { formatHandle } from '@/features/profile/domain/handle';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { useSpotHoursLabel } from '@/features/spots/useSpotHoursLabel';
import { colors, radius, spacing } from '@/theme/tokens';

import { friendFacesOf } from '../domain/mapLayers';
import { formatDistanceKm, shownDistanceKm } from '../domain/distance';
import type { CarouselCategory, CarouselItem } from '../domain/carousel';

type Props = {
  item: CarouselItem;
  // Cover photo from the venue catalog (third party, switchable server-side); null shows the illustration.
  photoUrl: string | null;
  // Banner of a night created by a user (signed URL); used only when there is no catalog photo.
  bannerUrl?: string | null;
  // The ~500 m cell, only when the location toggle is on (principle 3).
  you: LatLng | null;
  // Signed photos of the friends going (one batch per screen); a missing one draws the initial.
  urls: Record<string, string>;
  onPress: (item: CarouselItem) => void;
};

const COVER_SIZE = 88;
// Every card has this height (and cardWidth wide): longer texts are cut with an ellipsis, never stretch the card.
export const CARD_HEIGHT = 128;
// Space the carousel takes at the bottom of the map (above the floating tab bar): card, a margin and a gap, so the
// mandatory Apple Maps "Maps / Legal" attribution stays visible above the cards.
export const CAROUSEL_INSET = CARD_HEIGHT + spacing.lg + spacing.sm;
// Larger system fonts grow the texts up to here: the card is sized for it.
const MAX_FONT_SCALE = 1.3;
const LINE = 14;
export const CARD_GAP = spacing.sm;
// The next card peeks in from the right by this much.
const PEEK = 44;
const MAX_WIDTH = 360;

// One width for every card, from the window: a snap step is always card + gap.
export function cardWidth(windowWidth: number): number {
  return Math.min(MAX_WIDTH, windowWidth - 2 * spacing.lg - PEEK);
}

const LABEL_KEY: Record<CarouselCategory, string> = {
  own: 'map:cards.own.label',
  sponsored: 'ui:labels.sponsored',
  friends: 'map:cards.friends.label',
  busiest: 'map:cards.busiest.label',
  recommended: 'map:cards.recommended.label',
};

function toneOf(item: CarouselItem): LabelTone {
  if (item.category === 'own') return item.intent === 'maybe' ? 'maybe' : 'going';
  return item.category === 'recommended' ? 'maybe' : 'going';
}

function borderOf(item: CarouselItem): string {
  if (item.category === 'own')
    return item.intent === 'maybe' ? colors.maybeBorder : colors.goingBorder;
  return item.category === 'sponsored' ? colors.goingBorder : colors.border;
}

// The line under the name: the band ("20–30 persone", "pochi"), my intent, or why it is recommended.
function useDetailText() {
  const { t } = useTranslation('map');
  const bandLabel = useBandLabel();
  return (item: CarouselItem): string | null => {
    if (item.category === 'own' && item.intent) return t(`own.${item.intent}`);
    if (item.category === 'recommended' && item.reason) return t(`cards.${item.reason}`);
    if (item.band === null) return null;
    return item.band === 'pochi'
      ? bandLabel(item.band)
      : `${bandLabel(item.band)} ${t('ui:people')}`;
  };
}

function Friends({ item, urls }: Pick<Props, 'item' | 'urls'>) {
  const { t } = useTranslation('ui');
  const handles = item.handles ?? [];
  const summary = `${t('friendsGoing', { count: handles.length })} · ${handles.map(formatHandle).join(', ')}`;
  return (
    <View style={styles.friends}>
      <FriendFaces friends={friendFacesOf(handles, item.friendIds ?? null)} urls={urls} size={24} />
      <Text variant="body12" color="textSecondary" numberOfLines={1} style={styles.flex}>
        {summary}
      </Text>
    </View>
  );
}

export function VenueCarouselCard({ item, photoUrl, bannerUrl = null, you, urls, onPress }: Props) {
  const { t, i18n } = useTranslation('map');
  const { width } = useWindowDimensions();
  const detail = useDetailText()(item);
  const label = t(LABEL_KEY[item.category]);
  const km = shownDistanceKm(you, item.point);
  const distance =
    km === null ? null : t('card.distance', { km: formatDistanceKm(km, i18n.language) });
  // Hours first: they matter more than the distance when the line is cut.
  const metaLine = [useSpotHoursLabel()(item.hours), distance].filter(Boolean).join(' · ');
  const catalogUrl = photoUrl ?? item.photoUrl;
  const a11y =
    item.category === 'own' && item.intent
      ? t('cards.own.a11y', { venue: item.name, intent: t(`own.${item.intent}`) })
      : `${label}, ${item.name}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={a11y}
      onPress={() => onPress(item)}
      style={[styles.card, { width: cardWidth(width), borderColor: borderOf(item) }]}
    >
      <VenueCoverImage
        url={catalogUrl ?? bannerUrl}
        origin={catalogUrl ? 'catalog' : 'user'}
        kind={item.kind ?? 'club'}
        photoTestID="carousel-photo"
        style={styles.cover}
      />
      <View style={styles.texts}>
        <MonoLabel
          tone={toneOf(item)}
          numberOfLines={1}
          maxFontSizeMultiplier={MAX_FONT_SCALE}
          style={styles.tagText}
        >
          {label}
        </MonoLabel>
        <Text variant="body15Strong" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
          {item.name}
        </Text>
        {item.category === 'friends' ? (
          <Friends item={item} urls={urls} />
        ) : detail ? (
          <Text
            variant="body12"
            color="textSecondary"
            numberOfLines={1}
            maxFontSizeMultiplier={MAX_FONT_SCALE}
          >
            {detail}
          </Text>
        ) : null}
        <View style={styles.meta}>
          {metaLine ? (
            <Text
              variant="body12"
              color="textSecondary"
              numberOfLines={1}
              maxFontSizeMultiplier={MAX_FONT_SCALE}
              style={styles.metaText}
            >
              {metaLine}
            </Text>
          ) : null}
          {item.kind ? (
            <View style={styles.tag}>
              <Text
                variant="label10"
                color="textSecondary"
                numberOfLines={1}
                maxFontSizeMultiplier={MAX_FONT_SCALE}
                style={styles.tagText}
              >
                {t(`venues:kind.${item.kind}`)}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <Icon name="chevronRight" color="textSecondary" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    height: CARD_HEIGHT,
    padding: spacing.sm + 2,
    borderRadius: radius.card,
    overflow: 'hidden',
    borderWidth: 1,
    backgroundColor: colors.surface,
  },
  cover: { width: COVER_SIZE, height: COVER_SIZE, borderRadius: radius.button },
  texts: { flex: 1, minWidth: 0, gap: 3, justifyContent: 'center' },
  flex: { flex: 1 },
  friends: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  meta: { flexDirection: 'row', flexWrap: 'nowrap', alignItems: 'center', gap: spacing.sm },
  metaText: { flexShrink: 1 },
  tag: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    flexShrink: 0,
  },
  tagText: { lineHeight: LINE },
});
