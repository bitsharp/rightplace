import { json } from '../_shared/auth.ts';
import {
  belongsToVenue,
  parseEvent,
  parseSearchHits,
  type VibeEvent,
} from '../_shared/vibe/events.ts';

// The Vibe Events catalogue is rebuilt twice a day: 6 hours of cache keep us far below their 2 req/s limit.
export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
// At most this many fetch calls per venue: the search may rank other places' events first.
export const MAX_FETCHES = 3;

export type CachedEvent = { event: VibeEvent | null; fetchedAt: Date };

export type VibeHandlerDeps = {
  getUserId: (request: Request) => Promise<string | null>;
  // Only active Google venues: a spot is a private place someone typed, never sent to a third party.
  getVenueName: (venueId: string) => Promise<string | null>;
  readCache: (venueId: string) => Promise<CachedEvent | null>;
  writeCache: (venueId: string, event: VibeEvent | null) => Promise<void>;
  callTool: (name: string, args: Record<string, unknown>) => Promise<unknown>;
  now: () => Date;
};

async function readVenueId(request: Request): Promise<string | null> {
  try {
    const body = await request.json();
    const id = (body as { venueId?: unknown })?.venueId;
    return typeof id === 'string' && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
  } catch {
    return null;
  }
}

async function lookup(venueName: string, deps: VibeHandlerDeps): Promise<VibeEvent | null> {
  const hits = parseSearchHits(await deps.callTool('search', { query: venueName }));
  for (const hit of hits.slice(0, MAX_FETCHES)) {
    const event = parseEvent(await deps.callTool('fetch', { id: hit.id }), hit);
    if (event && belongsToVenue(event, venueName)) {
      const { text: _text, ...shown } = event;
      return shown;
    }
  }
  return null;
}

export async function handleVibeEvents(request: Request, deps: VibeHandlerDeps): Promise<Response> {
  if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  if ((await deps.getUserId(request)) === null) return json({ error: 'UNAUTHORIZED' }, 401);
  const venueId = await readVenueId(request);
  if (venueId === null) return json({ error: 'INVALID_ARGUMENT' }, 400);
  const venueName = await deps.getVenueName(venueId);
  if (venueName === null) return json({ event: null });
  const cached = await deps.readCache(venueId);
  if (cached && deps.now().getTime() - cached.fetchedAt.getTime() < CACHE_TTL_MS) {
    return json({ event: cached.event });
  }
  try {
    const event = await lookup(venueName, deps);
    await deps.writeCache(venueId, event);
    return json({ event });
  } catch {
    // Vibe Events down or rate limited: an old answer is better than none, and the page never breaks for it.
    return json({ event: cached?.event ?? null });
  }
}
