import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

import { useAppIsActive } from '@/lib/useAppIsActive';

import { STORIES_KEY } from './keys';

export const STORIES_REFETCH_MS = 60 * 1000;

// Friends' stories are posted on their phones: without this the strip kept the list loaded at start-up
// ("non si vedono subito le nuove storie", Miro, Dec 2026). Poll while the Feed is in front and the app in the
// foreground, and reload at once when either comes back. A post only becomes a story at the end of its night
// (visible_from), so there is nothing to push in real time: a poll is enough.
export function useStoriesLiveRefresh(): { refresh: () => Promise<void> } {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const appActive = useAppIsActive();
  const live = focused && appActive;
  const refresh = useCallback(
    () => queryClient.invalidateQueries({ queryKey: STORIES_KEY }),
    [queryClient],
  );
  const wasLive = useRef(live);
  useEffect(() => {
    if (live && !wasLive.current) void refresh();
    wasLive.current = live;
    if (!live) return;
    const timer = setInterval(() => void refresh(), STORIES_REFETCH_MS);
    return () => clearInterval(timer);
  }, [live, refresh]);
  return { refresh };
}
