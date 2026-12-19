import type { ExploreEvent, ExternalEvent, VenueTile } from './types';

const MAX_BADGE = 9;

// The newest photo post I may see wins; else the venue's own cover; else the tile shows only its name.
export function tileCover(
  tile: VenueTile,
  postPhotoUrls: Record<string, string>,
): string | undefined {
  const fromPost = tile.coverPostId ? postPhotoUrls[tile.coverPostId] : undefined;
  return fromPost ?? tile.coverPhotoUrl ?? undefined;
}

export function newBadge(count: number): string | null {
  if (count <= 0) return null;
  return count > MAX_BADGE ? `${MAX_BADGE}+` : String(count);
}

type CreatorEvent = {
  eventId: string;
  name: string;
  venueId: string;
  venueName: string;
  startsAt: string;
  isSponsored: boolean;
};

// Principle 9: only creator events that pay are SPONSORIZZATA; the Xceed nights follow, labelled with their source.
export function exploreEvents(creator: CreatorEvent[], external: ExternalEvent[]): ExploreEvent[] {
  const sponsored: ExploreEvent[] = creator
    .filter((event) => event.isSponsored)
    .map((event) => ({
      kind: 'sponsored',
      id: event.eventId,
      title: event.name,
      venueId: event.venueId,
      venueName: event.venueName,
      startsAt: event.startsAt,
    }));
  return [
    ...sponsored,
    ...external.map((event): ExploreEvent => ({ kind: 'external', id: event.eventId, event })),
  ];
}

// A venue with no photo gets one of the stock night photos: chosen from its id, so it never changes between visits.
export function placeholderIndex(venueId: string, count: number): number {
  let hash = 0;
  for (const char of venueId) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return hash % count;
}
