import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

import { Avatar, type AvatarIntent, type AvatarPhoto } from '@/components/ui/Avatar';
import { enlargeBy } from '@/components/ui/enlargeBy';
import { colors } from '@/theme/tokens';

const SIZE = 64;
export const STORY_RING_SIZE = SIZE;
const RING = 3;

type Props = {
  initial: string;
  tone: AvatarIntent;
  seen: boolean;
  photo?: AvatarPhoto;
  // The tap of the ring (opens the story): a long press on the face enlarges the photo instead.
  onPress?: () => void;
};

// Story ring from TopBar.dc.html: violet→cyan gradient while there is something new, plain border once seen.
export function StoryAvatar({ initial, tone, seen, photo, onPress }: Props) {
  const gradientId = `ring${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <View style={styles.box}>
      <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors.going} />
            <Stop offset="1" stopColor={colors.maybe} />
          </LinearGradient>
        </Defs>
        <Circle
          testID={seen ? 'story-ring-seen' : 'story-ring-new'}
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={SIZE / 2 - RING / 2}
          stroke={seen ? colors.border : `url(#${gradientId})`}
          strokeWidth={RING}
          fill="none"
        />
      </Svg>
      <Avatar
        intent={tone}
        initial={initial}
        size={SIZE - RING * 4}
        photo={photo}
        {...enlargeBy(onPress)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
});
