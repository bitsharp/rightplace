import type { ReactElement } from 'react';
import { FlatList, StyleSheet, useWindowDimensions } from 'react-native';

import { spacing } from '@/theme/tokens';

import type { VenueTile } from '../domain/types';
import { VenueTileView } from './VenueTileView';

const COLUMNS = 3;
const GAP = 2;

type Props = {
  tiles: VenueTile[];
  coverOf: (tile: VenueTile) => string | undefined;
  onOpen: (tile: VenueTile) => void;
  header: ReactElement;
  empty: ReactElement;
  refreshing: boolean;
  onRefresh: () => void;
  bottomInset: number;
};

// Three squares per row, edge to edge like Instagram Explore.
export function VenueGrid({
  tiles,
  coverOf,
  onOpen,
  header,
  empty,
  refreshing,
  onRefresh,
  bottomInset,
}: Props) {
  const { width } = useWindowDimensions();
  const size = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <FlatList
      testID="venue-grid"
      data={tiles}
      numColumns={COLUMNS}
      keyExtractor={(tile) => tile.venueId}
      ListHeaderComponent={header}
      ListEmptyComponent={empty}
      contentContainerStyle={[styles.content, { paddingBottom: bottomInset }]}
      columnWrapperStyle={styles.row}
      refreshing={refreshing}
      onRefresh={onRefresh}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <VenueTileView tile={item} size={size} coverUri={coverOf(item)} onOpen={onOpen} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { gap: GAP, paddingBottom: spacing.xxl },
  row: { gap: GAP },
});
