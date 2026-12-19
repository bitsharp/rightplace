import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoFrame } from '@/components/app/PhotoFrame';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { formatEventDate } from '../domain/eventDate';
import type { ExploreEvent } from '../domain/types';

type Props = { event: ExploreEvent; width: number; onOpen: (event: ExploreEvent) => void };

const ASPECT = 2 / 3;

const details = (event: ExploreEvent) =>
  event.kind === 'sponsored'
    ? { title: event.title, venue: event.venueName, startsAt: event.startsAt, image: undefined }
    : {
        title: event.event.title,
        venue: event.event.venueName ?? '',
        startsAt: event.event.startsAt,
        image: event.event.imageUrl ?? undefined,
      };

// Principle 9: SPONSORIZZATA only for creator events that pay; a night from Xceed says where it comes from.
export function EventTile({ event, width, onOpen }: Props) {
  const { t, i18n } = useTranslation('friends');
  const { title, venue, startsAt, image } = details(event);
  const date = formatEventDate(startsAt, i18n.language);
  const height = Math.round(width * ASPECT);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('explore.eventA11y', { title, venue, date })}
      onPress={() => onOpen(event)}
      style={[styles.tile, { width, height }]}
    >
      {image ? (
        <PhotoFrame height={height} uri={image} />
      ) : (
        <View style={[styles.empty, { height }]} />
      )}
      <View style={styles.caption}>
        <Text variant="label10" color={event.kind === 'sponsored' ? 'primary' : 'maybe'}>
          {t(event.kind === 'sponsored' ? 'explore.sponsored' : 'explore.source')}
        </Text>
        <Text variant="body13" numberOfLines={1}>
          {title}
        </Text>
        <Text variant="body12" color="textSecondary" numberOfLines={1}>
          {venue ? `${venue} · ${date}` : date}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.button, overflow: 'hidden', backgroundColor: colors.surface },
  empty: { backgroundColor: colors.surface },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: spacing.sm,
    gap: 2,
    backgroundColor: colors.backdrop,
  },
});
