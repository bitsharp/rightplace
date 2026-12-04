import { useEffect, useRef } from 'react';

const DOUBLE_TAP_MS = 300;

// Two presses within 300 ms are a double tap (the heart on a photo or a comment). `onSingle`, when given, runs for
// every press that is not the second of a pair, so a single tap keeps its normal action. With `deferSingle` the
// single tap waits for the window to pass (and never runs if a second press comes): needed when the single tap
// opens something the double tap must not open.
export function useDoubleTap(
  onDouble: () => void,
  onSingle?: () => void,
  deferSingle = false,
): () => void {
  const lastPress = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return () => {
    const now = Date.now();
    if (lastPress.current !== 0 && now - lastPress.current < DOUBLE_TAP_MS) {
      lastPress.current = 0;
      clearTimeout(timer.current);
      onDouble();
      return;
    }
    lastPress.current = now;
    if (!deferSingle) return onSingle?.();
    clearTimeout(timer.current);
    timer.current = setTimeout(() => onSingle?.(), DOUBLE_TAP_MS);
  };
}
