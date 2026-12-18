import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';

import { loadEnv } from '@/lib/env';

import { fetchVibeEvent } from './api';

const ONE_HOUR_MS = 60 * 60 * 1000;

// Only real venues (never a spot, which is somebody's private place) and only while the switch is on: Vibe Events
// has not authorized the reuse of their content yet. A failure simply shows nothing.
export function useVibeEvent(venueId: string, isSpot: boolean) {
  const enabled = useMemo(() => loadEnv().vibeEventsEnabled, []);
  return useQuery({
    queryKey: ['venueVibeEvent', venueId],
    queryFn: () => fetchVibeEvent(venueId),
    enabled: enabled && !isSpot && venueId !== '',
    staleTime: ONE_HOUR_MS,
    retry: false,
  });
}
