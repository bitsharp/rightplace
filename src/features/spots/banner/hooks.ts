import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { pickPhoto, preparePhoto } from '@/lib/photos/photos';

import { fetchSpotBannerUrl, uploadAndSetSpotBanner } from './api';

// Signed URLs last 1 h: refreshed a little earlier. Never persisted to disk (they are someone's photo).
const BANNER_STALE_MS = 50 * 60 * 1000;
const PRIVATE = { persist: false } as const;

export const spotBannerKey = (venueId: string) => ['spotBanner', venueId] as const;

// Absent venueId = not a user spot: nothing to ask.
export function useSpotBannerUrl(venueId: string | undefined) {
  return useQuery({
    queryKey: spotBannerKey(venueId ?? ''),
    queryFn: () => (venueId ? fetchSpotBannerUrl(venueId) : null),
    enabled: venueId !== undefined,
    staleTime: BANNER_STALE_MS,
    meta: PRIVATE,
  });
}

export function useSetSpotBanner() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: uploadAndSetSpotBanner,
    onSettled: (_data, _error, input) =>
      queryClient.invalidateQueries({ queryKey: spotBannerKey(input.venueId) }),
  });
}

// Gallery only: the system picker needs no permission and the app sees only the chosen photo. The file kept here
// is already the EXIF-free JPEG (preparePhoto), never the original.
export function useBannerPicker() {
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const pick = async () => {
    setFailed(false);
    try {
      const result = await pickPhoto('library');
      if (result.status === 'picked') setUri(await preparePhoto(result.photo));
    } catch {
      setFailed(true);
    }
  };
  return { uri, failed, pick, remove: () => setUri(null) };
}
