import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoFrame } from '@/components/app/PhotoFrame';
import { Text } from '@/components/ui/Text';
import { isVideoUri } from '@/lib/videos/mediaKind';
import { colors, radius, spacing } from '@/theme/tokens';

import { newBadge, placeholderIndex } from '../domain/explore';
import type { VenueTile } from '../domain/types';

// Stock night photos (from Luca's mock-up, Dec 2026) for venues with no post photo and no cover of their own.
const NIGHT_PHOTOS = [
  require('../../../../assets/images/nights/night-1.webp'),
  require('../../../../assets/images/nights/night-2.webp'),
  require('../../../../assets/images/nights/night-3.webp'),
  require('../../../../assets/images/nights/night-4.webp'),
  require('../../../../assets/images/nights/night-5.webp'),
  require('../../../../assets/images/nights/night-6.webp'),
  require('../../../../assets/images/nights/night-7.webp'),
  require('../../../../assets/images/nights/night-8.webp'),
  require('../../../../assets/images/nights/night-9.webp'),
] as number[];

type Props = {
  tile: VenueTile;
  size: number;
  coverUri?: string;
  onOpen: (tile: VenueTile) => void;
};

// One square of the grid: the newest photo of the place (or its own cover), its name, and how many posts I have not
// seen yet. A place with nothing to show still has its square, with a stock night photo: every venue is always there.
// A photo link that does not load (an old or broken Google link: Alcatraz, Dec 2026) gets the stock photo too.
export function VenueTileView({ tile, size, coverUri, onOpen }: Props) {
  const { t } = useTranslation('friends');
  const badge = newBadge(tile.newCount);
  const [failedUri, setFailedUri] = useState<string | null>(null);
  const photo = coverUri && coverUri !== failedUri ? coverUri : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('explore.tileA11y', { venue: tile.name, count: tile.newCount })}
      onPress={() => onOpen(tile)}
      style={{ width: size, height: size }}
    >
      {photo && isVideoUri(photo) ? (
        <PhotoFrame height={size} uri={photo} cacheKey={tile.coverPostId ?? undefined} />
      ) : photo ? (
        <Image
          testID="venue-tile-photo"
          source={tile.coverPostId ? { uri: photo, cacheKey: tile.coverPostId } : { uri: photo }}
          // A post photo is ephemeral (principle 5): memory only. The venue's own cover is public.
          cachePolicy={tile.coverPostId ? 'memory' : 'memory-disk'}
          contentFit="cover"
          accessible={false}
          onError={() => setFailedUri(photo)}
          style={[styles.empty, { width: size, height: size }]}
        />
      ) : (
        <Image
          testID="venue-tile-placeholder"
          source={NIGHT_PHOTOS[placeholderIndex(tile.venueId, NIGHT_PHOTOS.length)]}
          contentFit="cover"
          accessible={false}
          style={[styles.empty, { width: size, height: size }]}
        />
      )}
      <View style={styles.caption}>
        <Text variant="body12" numberOfLines={2} style={styles.name}>
          {tile.name}
        </Text>
      </View>
      {badge ? (
        <View testID={`venue-tile-new-${tile.venueId}`} style={styles.badge}>
          <Text variant="label10" color="text">
            {badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  empty: { backgroundColor: colors.surface },
  caption: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: spacing.xs,
    backgroundColor: colors.backdrop,
  },
  name: { color: colors.text },
  badge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    minWidth: 20,
    height: 20,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
