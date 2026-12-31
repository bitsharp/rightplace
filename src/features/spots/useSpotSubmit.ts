import { useSession } from '@/features/auth/useSession';
import type { Intent } from '@/features/nights/domain/band';
import type { LatLng } from '@/features/profile/domain/coarsen';

import type { SpotAudience } from './api';
import { useSetSpotBanner } from './banner/hooks';
import type { SpotHours } from './domain/spotHours';
import { useDeclareAtSpot } from './hooks';

type Submit = {
  point: LatLng;
  name: string;
  intent: Intent;
  audience: SpotAudience;
  hours: SpotHours;
  bannerUri: string | null;
};

// Declaration first, banner second: the night must exist before its photo. If only the banner fails the night is
// already declared; pressing again re-uses the same spot (same name and point) and retries the photo.
export function useSpotSubmit(onDone: () => void) {
  const { userId } = useSession();
  const declare = useDeclareAtSpot();
  const banner = useSetSpotBanner();

  const submit = ({ point, name, intent, audience, hours, bannerUri }: Submit) =>
    declare.mutate(
      { ...point, name, intent, audience, hours },
      {
        onSuccess: ({ venueId }) => {
          if (!bannerUri || !userId) return onDone();
          banner.mutate({ userId, venueId, cleanUri: bannerUri }, { onSuccess: onDone });
        },
      },
    );

  return {
    submit,
    pending: declare.isPending || banner.isPending,
    declareError: declare.error,
    bannerFailed: banner.isError,
  };
}
