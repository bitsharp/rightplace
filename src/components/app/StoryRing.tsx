import { useId, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { colors } from '@/theme/tokens';

type Props = {
  // Outer size of the ring; the face inside should be about `size - 4 * stroke`.
  size: number;
  seen: boolean;
  stroke?: number;
  children: ReactNode;
};

// Story ring from TopBar.dc.html: violet→cyan gradient while there is something new, plain border once seen.
export function StoryRing({ size, seen, stroke = 3, children }: Props) {
  const gradientId = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.going} />
            <Stop offset="1" stopColor={colors.maybe} />
          </LinearGradient>
        </Defs>
        <Circle
          testID={seen ? 'story-ring-seen' : 'story-ring-new'}
          cx={size / 2}
          cy={size / 2}
          r={size / 2 - stroke / 2}
          stroke={seen ? colors.border : `url(#${gradientId})`}
          strokeWidth={stroke}
          fill="none"
        />
      </Svg>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } });
