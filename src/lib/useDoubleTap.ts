import { useRef } from 'react';

const DOUBLE_TAP_MS = 300;

// Two presses within 300 ms are a double tap (the heart on a photo or a comment). `onSingle`, when given, runs for
// every press that is not the second of a pair, so a single tap keeps its normal action.
export function useDoubleTap(onDouble: () => void, onSingle?: () => void): () => void {
  const lastPress = useRef(0);
  return () => {
    const now = Date.now();
    if (lastPress.current !== 0 && now - lastPress.current < DOUBLE_TAP_MS) {
      lastPress.current = 0;
      onDouble();
      return;
    }
    lastPress.current = now;
    onSingle?.();
  };
}
