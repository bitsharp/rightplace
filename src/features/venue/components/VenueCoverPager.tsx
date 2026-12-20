import { Image } from 'expo-image';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { PhotoViewer } from '@/components/app/PhotoViewer';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { colors, radius, spacing } from '@/theme/tokens';

import { HeroFade } from './HeroGradients';

export type CoverPage = {
  id: 'poster' | 'photo';
  uri: string;
  caption: string;
  // A poster is shown whole (its text must not be cut); a photo fills the frame.
  fit: 'contain' | 'cover';
  label: string;
};

type Props = { pages: CoverPage[]; onPageError: (id: CoverPage['id']) => void };

// Luca, Dec 20: the night's poster from Xceed comes first, the venue's own photo follows (swipe).
export function VenueCoverPager({ pages, onPageError }: Props) {
  const { t } = useTranslation('venue');
  const { width } = useWindowDimensions();
  const [current, setCurrent] = useState(0);
  const [viewer, setViewer] = useState<number | null>(null);
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setCurrent(Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1)));
  return (
    <>
      <ScrollView
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onScroll}
        style={StyleSheet.absoluteFill}
      >
        {pages.map((page, index) => (
          <Pressable
            key={page.id}
            testID={`venue-cover-page-${page.id}`}
            accessibilityRole="button"
            accessibilityLabel={page.label}
            accessibilityHint={t('xceed.page', { current: index + 1, total: pages.length })}
            onPress={() => setViewer(index)}
            // Explicit size: a horizontal ScrollView does not stretch its pages to its own height.
            style={{ width, height: width * PAGE_RATIO }}
          >
            <Image
              testID={page.id === 'poster' ? 'venue-cover-image-poster' : 'venue-cover-image'}
              source={{ uri: page.uri }}
              cachePolicy="memory-disk"
              contentFit={page.fit}
              onError={() => onPageError(page.id)}
              style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={styles.caption}>
              <MonoLabel>{page.caption}</MonoLabel>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <HeroFade />
      {pages.length > 1 ? (
        <View pointerEvents="none" style={styles.dots}>
          {pages.map((page, index) => (
            <View
              key={page.id}
              testID="venue-cover-dot"
              style={[styles.dot, index === current && styles.dotOn]}
            />
          ))}
        </View>
      ) : null}
      <PhotoViewer
        photos={pages.map((page) => ({ id: page.id, uri: page.uri }))}
        index={viewer}
        onClose={() => setViewer(null)}
      />
    </>
  );
}

const DOT = 6;
// Same frame as the venue hero (4:3).
const PAGE_RATIO = 3 / 4;

const styles = StyleSheet.create({
  caption: { position: 'absolute', right: spacing.xl, bottom: spacing.sm },
  dots: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: spacing.sm,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: spacing.xs,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.pill,
    backgroundColor: colors.textSecondary,
  },
  dotOn: { backgroundColor: colors.text },
});
