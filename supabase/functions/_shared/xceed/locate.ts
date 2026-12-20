import { languageFor, mapKind } from '../places/textSearch.ts';
import type { VenueKind } from '../places/types.ts';

// Dec 20 2026 (Luca: every Xceed venue on the map). A venue of an Xceed night that is not in our catalogue is looked
// up on Google Places (Text Search, one result, the minimal field mask), saved as a normal venue and linked to the
// name Xceed uses. Places terms: only the place id is kept beyond 30 days (expire_stale_places), the rest is refreshed.

export type VenueToLocate = {
  city_slug: string;
  city_name: string;
  country: string;
  lat: number;
  lng: number;
  radius_m: number;
  venue_name: string;
};

// Row accepted by public.upsert_search_place.
export type FoundPlace = {
  google_place_id: string;
  name: string;
  kind: VenueKind;
  lat: number;
  lng: number;
  address: string | null;
  types: string[];
};

const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK =
  'places.id,places.displayName,places.location,places.formattedAddress,places.primaryType,places.types';

export function buildPlaceLookup(venue: VenueToLocate, apiKey: string): { url: string; init: RequestInit } {
  const hasCity = venue.venue_name.toLowerCase().includes(venue.city_name.toLowerCase());
  const textQuery = hasCity ? venue.venue_name : `${venue.venue_name} ${venue.city_name}`;
  return {
    url: TEXT_SEARCH_URL,
    init: {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': apiKey, 'X-Goog-FieldMask': FIELD_MASK },
      body: JSON.stringify({
        textQuery,
        locationBias: {
          circle: { center: { latitude: venue.lat, longitude: venue.lng }, radius: venue.radius_m },
        },
        languageCode: languageFor(venue.country),
        pageSize: 1,
      }),
    },
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function placeOf(response: unknown): FoundPlace | null {
  if (!isRecord(response) || !Array.isArray(response.places)) return null;
  const place: unknown = response.places[0];
  if (!isRecord(place)) return null;
  const name = isRecord(place.displayName) ? place.displayName.text : undefined;
  const location = isRecord(place.location) ? place.location : {};
  const { latitude, longitude } = location;
  if (typeof place.id !== 'string' || place.id === '' || typeof name !== 'string' || name === '') return null;
  if (typeof latitude !== 'number' || typeof longitude !== 'number') return null;
  const primaryType = typeof place.primaryType === 'string' ? place.primaryType : undefined;
  return {
    google_place_id: place.id,
    name,
    kind: mapKind(primaryType, 'club'),
    lat: latitude,
    lng: longitude,
    address: typeof place.formattedAddress === 'string' ? place.formattedAddress : null,
    types: Array.isArray(place.types) ? place.types.filter((t): t is string => typeof t === 'string') : [],
  };
}

export type LocateDeps = {
  toLocate: () => Promise<VenueToLocate[]>;
  lookup: (venue: VenueToLocate) => Promise<unknown>;
  // Saves the place as a venue of the city; rejects when it is outside the city.
  save: (citySlug: string, place: FoundPlace) => Promise<string>;
  link: (citySlug: string, venueName: string, venueId: string | null) => Promise<number>;
};

export type LocateResult = { looked_up: number; found: number; linked: number };

// One venue at a time (a handful a day). Google down: nothing is remembered, the next import retries.
export async function locateVenues(deps: LocateDeps): Promise<LocateResult> {
  const result: LocateResult = { looked_up: 0, found: 0, linked: 0 };
  for (const venue of await deps.toLocate()) {
    result.looked_up += 1;
    let response: unknown;
    try {
      response = await deps.lookup(venue);
    } catch {
      continue;
    }
    const place = placeOf(response);
    const venueId = place ? await deps.save(venue.city_slug, place).catch(() => null) : null;
    if (venueId) result.found += 1;
    result.linked += await deps.link(venue.city_slug, venue.venue_name, venueId);
  }
  return result;
}
