import { z } from 'zod';

import { parsePosts } from '@/features/posts/api';
import type { FeedCursor, FeedPost } from '@/features/posts/domain/types';
import { VENUE_KINDS } from '@/features/venues/domain/venueList';
import { callRpc } from '@/lib/callRpc';

import type { ExternalEvent, VenueTile } from './domain/types';

export const VENUE_POSTS_PAGE_SIZE = 20;

const gridSchema = z.object({
  venue_id: z.string(),
  name: z.string(),
  kind: z.enum(VENUE_KINDS).catch('other'),
  post_count: z.number().int(),
  new_count: z.number().int(),
  last_post_at: z.string().nullable(),
  cover_post_id: z.string().nullable(),
  cover_photo_url: z.string().nullable(),
});

const eventSchema = z.object({
  event_id: z.string(),
  title: z.string(),
  venue_name: z.string().nullable(),
  venue_id: z.string().nullable(),
  starts_at: z.string(),
  ends_at: z.string().nullable(),
  image_url: z.string().nullable(),
  url: z.string(),
  genres: z.array(z.string()).catch([]),
  lineup: z.array(z.string()).catch([]),
  about: z.string().nullable().catch(null),
  lat: z.number().nullable().catch(null),
  lng: z.number().nullable().catch(null),
});

// Tonight's nights come first (the server orders by start): 100 covers the city's next days.
const EXTERNAL_EVENTS_LIMIT = 100;

// Every venue of the city with counts of the posts I may see there; new ones first (the server orders).
export async function fetchVenueGrid(citySlug: string): Promise<VenueTile[]> {
  const rows = z
    .array(gridSchema)
    .parse(await callRpc<unknown>('get_venue_feed_grid', { p_city_slug: citySlug }));
  return rows.map((row) => ({
    venueId: row.venue_id,
    name: row.name,
    kind: row.kind,
    postCount: row.post_count,
    newCount: row.new_count,
    lastPostAt: row.last_post_at,
    coverPostId: row.cover_post_id,
    coverPhotoUrl: row.cover_photo_url,
  }));
}

// The posts of one venue I may see (public ones, and those of the people I follow): the server decides.
export async function fetchVenuePostsPage(
  venueId: string,
  cursor?: FeedCursor,
): Promise<FeedPost[]> {
  return parsePosts(
    await callRpc<unknown>('get_venue_posts', {
      p_venue_id: venueId,
      p_before_visible: cursor?.beforeVisible ?? null,
      p_before_id: cursor?.beforeId ?? null,
      p_limit: VENUE_POSTS_PAGE_SIZE,
    }),
  );
}

export async function markVenueSeen(venueId: string): Promise<void> {
  await callRpc<unknown>('mark_venue_feed_seen', { p_venue_id: venueId });
}

export async function fetchExternalEvents(citySlug: string): Promise<ExternalEvent[]> {
  const rows = z.array(eventSchema).parse(
    await callRpc<unknown>('get_external_events', {
      p_city_slug: citySlug,
      p_limit: EXTERNAL_EVENTS_LIMIT,
    }),
  );
  return rows.map((row) => ({
    eventId: row.event_id,
    title: row.title,
    venueName: row.venue_name,
    venueId: row.venue_id,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    imageUrl: row.image_url,
    url: row.url,
    genres: row.genres,
    lineup: row.lineup,
    about: row.about,
    lat: row.lat,
    lng: row.lng,
  }));
}
