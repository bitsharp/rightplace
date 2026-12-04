import type { ReactNode } from 'react';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { selectionFeedback } from '@/lib/haptics';

// Past this distance (dp) a release means "reply". The bubble follows the finger up to MAX_PULL.
export const REPLY_SWIPE_THRESHOLD = 56;
const MAX_PULL = 72;
// Only a clearly horizontal drag to the right claims the touch: vertical scrolling and long press stay untouched.
const RIGHT_ACTIVATION = 16;
const VERTICAL_FAIL = [-12, 12] as [number, number];

type Props = { enabled?: boolean; onReply: () => void; children: ReactNode };

// Swipe a message to the right to reply to it (same as the "Reply" entry of its menu).
export function SwipeToReply({ enabled = true, onReply, children }: Props) {
  const pull = useSharedValue(0);
  const fire = () => {
    selectionFeedback();
    onReply();
  };
  const gesture = usePanGesture({
    testID: 'swipe-reply',
    enabled,
    activeOffsetX: RIGHT_ACTIVATION,
    failOffsetY: VERTICAL_FAIL,
    onUpdate: (event) => {
      'worklet';
      pull.set(Math.min(Math.max(event.translationX, 0), MAX_PULL));
    },
    onDeactivate: (event) => {
      'worklet';
      if (event.translationX >= REPLY_SWIPE_THRESHOLD) scheduleOnRN(fire);
      pull.set(withSpring(0));
    },
  });
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: pull.get() }] }));
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={style}>{children}</Animated.View>
    </GestureDetector>
  );
}
