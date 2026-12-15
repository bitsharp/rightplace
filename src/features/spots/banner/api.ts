import { z } from 'zod';

import { callRpc } from '@/lib/callRpc';
import { uploadPhoto } from '@/lib/photos/photos';
import { RpcError, toRpcErrorCode } from '@/lib/rpcError';
import { supabase } from '@/lib/supabase';

const urlsSchema = z.object({ urls: z.array(z.object({ venueId: z.string(), url: z.string() })) });

// The banner has no public URL: the Edge Function signs (1 h) only what get_spot_banner_paths returns for me,
// i.e. spots I may see (a friends-only spot only to its audience, a hidden spot to nobody).
export async function fetchSpotBannerUrl(venueId: string): Promise<string | null> {
  const { data, error } = await supabase.functions.invoke('spot-banner-urls', {
    body: { venueIds: [venueId] },
  });
  if (error) throw new RpcError(toRpcErrorCode(error));
  return urlsSchema.parse(data).urls.find((item) => item.venueId === venueId)?.url ?? null;
}

type SetBannerInput = { userId: string; venueId: string; cleanUri: string };

// `cleanUri` is the output of preparePhoto (EXIF-free JPEG). The RPC accepts only <my id>/<uuid>.jpg on a live
// spot I created, and queues the previous file for removal.
export async function uploadAndSetSpotBanner({ userId, venueId, cleanUri }: SetBannerInput) {
  const path = await uploadPhoto('spot-banners', userId, cleanUri);
  await callRpc('set_spot_banner', { p_venue_id: venueId, p_path: path });
}
