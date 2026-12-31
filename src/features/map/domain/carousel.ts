import { bandRank, type Band } from '@/features/nights/domain/band';
import type { LatLng } from '@/features/profile/domain/coarsen';
import type { SpotHours } from '@/features/spots/domain/spotHours';
import type { VenueKind } from '@/features/venues/domain/venueList';

import type { BusiestVenue, MyDeclaration, RecommendedVenue } from '../api';

import type { FriendVenue, MapVenue } from './mapLayers';

export type CarouselCategory = 'own' | 'sponsored' | 'friends' | 'busiest' | 'recommended';

// One card of the carousel over the map. Only catalog data, my own plan, bands (already k-anonymous) and the
// friends the server lists (accepted follows): never an exact count (principles 1, 2, 6).
export type CarouselItem = {
  category: CarouselCategory;
  venueId: string;
  name: string;
  kind: VenueKind | null;
  // Where the map moves when the card is reached; null when no row of the map knows the venue.
  point: LatLng | null;
  band: Band | null;
  photoUrl: string | null;
  intent?: MyDeclaration['intent'];
  reason?: RecommendedVenue['reason'];
  handles?: string[];
  friendIds?: string[];
  hours?: SpotHours;
};

export type CarouselSources = {
  own: MyDeclaration | null;
  // Coordinates of my venue when the map rows do not list it (from the venue detail).
  ownPoint: LatLng | null;
  rows: readonly MapVenue[];
  sponsored: MapVenue | null;
  friendVenues: readonly FriendVenue[];
  busiest: readonly BusiestVenue[];
  recommended: RecommendedVenue | null;
};

function lookup(rows: readonly MapVenue[], venueId: string) {
  const row = rows.find((candidate) => candidate.venueId === venueId);
  return {
    kind: row?.kind ?? null,
    point: row ? { lat: row.lat, lng: row.lng } : null,
    hours: row?.hours,
  };
}

const base = (
  category: CarouselCategory,
  venueId: string,
  name: string,
  rows: readonly MapVenue[],
): CarouselItem => ({
  category,
  venueId,
  name,
  ...lookup(rows, venueId),
  band: null,
  photoUrl: null,
});

// "Stasera" bands only for real hot spots: a spot below k has none to show.
const hotBand = (row: MapVenue): Band | null => (row.isHotSpot ? row.goingBand : null);

function ownItem({ own, ownPoint, rows }: CarouselSources): CarouselItem[] {
  if (!own) return [];
  const item = base('own', own.venueId, own.venueName, rows);
  return [{ ...item, point: item.point ?? ownPoint, intent: own.intent }];
}

function sponsoredItem({ sponsored, rows }: CarouselSources): CarouselItem[] {
  if (!sponsored) return [];
  const item = base('sponsored', sponsored.venueId, sponsored.name, rows);
  return [{ ...item, kind: sponsored.kind, band: hotBand(sponsored) }];
}

function friendItems({ friendVenues, rows }: CarouselSources): CarouselItem[] {
  return friendVenues.map((venue) => ({
    ...base('friends', venue.venueId, venue.name, rows),
    handles: venue.handles,
    friendIds: venue.friendIds,
  }));
}

function busiestItems({ busiest, rows }: CarouselSources): CarouselItem[] {
  return busiest.map((venue) => ({
    ...base('busiest', venue.venueId, venue.name, rows),
    kind: venue.kind,
    band: venue.goingBand,
    photoUrl: venue.photoUrl,
  }));
}

function recommendedItem({ recommended, rows }: CarouselSources): CarouselItem[] {
  if (!recommended) return [];
  const item = base('recommended', recommended.venueId, recommended.name, rows);
  return [{ ...item, kind: recommended.kind, reason: recommended.reason }];
}

// How crowded a venue is tonight, for ordering only (the card still shows the going band). The highest of
// going/maybe, from the busiest list (estimates included, k-anonymous server side) and from the map row when it
// is a real hot spot; a spot below k has no band and counts as the quietest (principle 2).
function crowdRank(venueId: string, { busiest, rows }: CarouselSources): number {
  const bands: (Band | null)[] = [];
  const fromBusiest = busiest.find((venue) => venue.venueId === venueId);
  if (fromBusiest) bands.push(fromBusiest.goingBand, fromBusiest.maybeBand);
  const row = rows.find((candidate) => candidate.venueId === venueId);
  if (row?.isHotSpot) bands.push(row.goingBand, row.maybeBand);
  return Math.max(-1, ...bands.map((band) => (band === null ? -1 : bandRank(band))));
}

// Position in "i più animati di solito" (current hour and the next 3): lower is busier, absent is last.
function typicalRank(venueId: string, { busiest }: CarouselSources): number {
  const index = busiest.findIndex((venue) => venue.venueId === venueId);
  return index === -1 ? Number.POSITIVE_INFINITY : index;
}

function byBusiest(sources: CarouselSources) {
  return (a: CarouselItem, b: CarouselItem): number =>
    crowdRank(b.venueId, sources) - crowdRank(a.venueId, sources) ||
    typicalRank(a.venueId, sources) - typicalRank(b.venueId, sources) ||
    a.name.localeCompare(b.name);
}

// The one list under the map: my night first, then every other venue from the busiest of the current hours
// (tonight's band, then the "di solito" ranking, then name). The category is only the card's label: "sponsored"
// stays labelled (principle 9) but gets no fixed position. A venue appears once, in the first category listing it.
export function buildCarouselItems(sources: CarouselSources): CarouselItem[] {
  const seen = new Set<string>();
  const unique = [
    ...ownItem(sources),
    ...sponsoredItem(sources),
    ...friendItems(sources),
    ...busiestItems(sources),
    ...recommendedItem(sources),
  ].filter((item) => {
    if (seen.has(item.venueId)) return false;
    seen.add(item.venueId);
    return true;
  });
  const mine = unique.filter((item) => item.category === 'own');
  const others = unique.filter((item) => item.category !== 'own');
  return [...mine, ...others.sort(byBusiest(sources))];
}
