import { useEffect, useRef, useState, type RefObject } from 'react';
import type { FlatList } from 'react-native';

export const HIGHLIGHT_MS = 1500;

// Tap on the quote of a reply: scroll the (inverted) list to the original message if it is loaded, and light it up
// for a moment. `listRef` is the ref given to the FlatList and `keys` the list's own keys in display order; a message that is not loaded changes nothing.
export function useScrollToMessage(listRef: RefObject<FlatList | null>, keys: string[]) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  useEffect(() => () => clearTimeout(timer.current), []);
  const scrollTo = (messageId: string) => {
    const index = keys.indexOf(messageId);
    if (index < 0) return;
    listRef.current?.scrollToIndex({ index, animated: true, viewPosition: 0.5 });
    setHighlightedId(messageId);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHighlightedId(null), HIGHLIGHT_MS);
  };
  // The target may be far beyond what the list has measured: get close first, the list then renders the rest.
  const onScrollToIndexFailed = (info: { index: number; averageItemLength: number }) =>
    listRef.current?.scrollToOffset({
      offset: info.averageItemLength * info.index,
      animated: true,
    });
  return { highlightedId, scrollTo, onScrollToIndexFailed };
}
