import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoFrame } from '@/components/app/PhotoFrame';
import { Text } from '@/components/ui/Text';
import { colors, radius, spacing } from '@/theme/tokens';

import { newBadge } from '../domain/explore';
import type { VenueTile } from '../domain/types';

type Props = {
  tile: VenueTile;
  size: number;
  coverUri?: string;
  onOpen: (tile: VenueTile) => void;
};

// One square of the grid: the newest photo of the place (or its own cover), its name, and how many posts I have not
// seen yet. A place with nothing to show still has its square: every venue is always there.
export function VenueTileView({ tile, size, coverUri, onOpen }: Props) {
  const { t } = useTranslation('friends');
  const badge = newBadge(tile.newCount);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('explore.tileA11y', { venue: tile.name, count: tile.newCount })}
      onPress={() => onOpen(tile)}
      style={{ width: size, height: size }}
    >
      {coverUri ? (
        <PhotoFrame height={size} uri={coverUri} cacheKey={tile.coverPostId ?? undefined} />
      ) : (
        <View testID="venue-tile-empty" style={[styles.empty, { width: size, height: size }]} />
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
  empty: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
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
