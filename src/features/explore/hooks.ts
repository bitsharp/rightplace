import { useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect } from 'react';

import { nextCursor } from '@/features/posts/domain/feedPages';
import type { FeedCursor } from '@/features/posts/domain/types';
import { venuePostsKey } from '@/features/posts/keys';
import { useManualRefresh } from '@/lib/useManualRefresh';

import {
  fetchExternalEvents,
  fetchVenueGrid,
  fetchVenuePostsPage,
  markVenueSeen,
  VENUE_POSTS_PAGE_SIZE,
} from './api';

export const VENUE_GRID_ROOT_KEY = ['venueGrid'] as const;
export const venueGridKey = (citySlug: string) => [...VENUE_GRID_ROOT_KEY, citySlug] as const;
export const externalEventsKey = (citySlug: string) => ['externalEvents', citySlug] as const;

const GRID_REFETCH_MS = 60 * 1000;
// Xceed is read once a day: an hour is fresh enough.
const EVENTS_STALE_MS = 60 * 60 * 1000;

// Principle 5: other people's posts and what I have seen never go to disk.
const PRIVATE = { persist: false } as const;

export function useVenueGrid(citySlug: string) {
  const focused = useIsFocused();
  return useQuery({
    queryKey: venueGridKey(citySlug),
    queryFn: () => fetchVenueGrid(citySlug),
    enabled: citySlug !== '',
    refetchInterval: focused ? GRID_REFETCH_MS : false,
    refetchOnWindowFocus: true,
    meta: PRIVATE,
  });
}

export function useVenuePosts(venueId: string) {
  const query = useInfiniteQuery({
    queryKey: venuePostsKey(venueId),
    initialPageParam: undefined as FeedCursor | undefined,
    queryFn: ({ pageParam }) => fetchVenuePostsPage(venueId, pageParam),
    getNextPageParam: (lastPage) => nextCursor(lastPage, VENUE_POSTS_PAGE_SIZE),
    enabled: venueId !== '',
    meta: PRIVATE,
  });
  const manual = useManualRefresh(query.refetch);
  return {
    posts: query.data?.pages.flat() ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    isRefreshing: manual.isRefreshing,
    hasMore: query.hasNextPage,
    loadMore: () => {
      if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
    },
    refresh: manual.refresh,
  };
}

// Opening a venue clears its "new" badge: the grid is asked again once the server knows.
export function useOpenVenueFeed(venueId: string) {
  const queryClient = useQueryClient();
  useEffect(() => {
    if (venueId === '') return;
    markVenueSeen(venueId)
      .then(() => queryClient.invalidateQueries({ queryKey: VENUE_GRID_ROOT_KEY }))
      .catch(() => undefined); // the badge simply stays until the next visit
  }, [venueId, queryClient]);
}

export function useExternalEvents(citySlug: string) {
  return useQuery({
    queryKey: externalEventsKey(citySlug),
    queryFn: () => fetchExternalEvents(citySlug),
    enabled: citySlug !== '',
    staleTime: EVENTS_STALE_MS,
  });
}
