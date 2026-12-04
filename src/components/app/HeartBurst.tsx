import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';

import { Icon } from '@/components/ui/Icon';

const DURATION_MS = 700;

// The heart that pops over a photo on a double tap. `count` goes up at every double tap; 0 shows nothing.
export function HeartBurst({ count }: { count: number }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (count === 0) return;
    progress.setValue(0);
    Animated.timing(progress, { toValue: 1, duration: DURATION_MS, useNativeDriver: true }).start();
  }, [count, progress]);
  if (count === 0) return null;
  return (
    <Animated.View
      testID="heart-burst"
      pointerEvents="none"
      style={[
        styles.heart,
        {
          opacity: progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [
            {
              scale: progress.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.5, 1.2, 1] }),
            },
          ],
        },
      ]}
    >
      <Icon name="heart" size={64} color="going" filled />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  heart: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
