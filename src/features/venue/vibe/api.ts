import { z } from 'zod';

import { supabase } from '@/lib/supabase';

const https = z.url({ protocol: /^https$/ });

const vibeEventSchema = z.object({
  title: z.string(),
  url: https,
  category: z.string().nullable(),
  vibe: z.string().nullable(),
  imageUrl: https.nullable(),
  date: z.string().nullable(),
});

export type VibeEvent = z.infer<typeof vibeEventSchema>;

const responseSchema = z.object({ event: vibeEventSchema.nullable() });

// The Edge Function talks to Vibe Events (and caches for 6 h): the client never calls a third party itself.
export async function fetchVibeEvent(venueId: string): Promise<VibeEvent | null> {
  const { data, error } = await supabase.functions.invoke('venue-vibe-events', {
    body: { venueId },
  });
  if (error) throw new Error('venue-vibe-events failed');
  return responseSchema.parse(data).event;
}
