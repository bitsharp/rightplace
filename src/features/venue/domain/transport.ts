import { isGooglePlaceId } from '@/features/venues/domain/googleMaps';

export type TransportProvider =
  'taxi' | 'uber' | 'freenow' | 'cabify' | 'lime' | 'transit' | 'bike';
export type TransportLink = {
  provider: TransportProvider;
  primaryUrl: string;
  fallbackUrl?: string;
};
export type TransportDirection = 'there' | 'back';

type Input = {
  direction: TransportDirection;
  venue: { name: string; lat: number; lng: number; googlePlaceId: string };
  city: { country: string; taxiNumber: string | null };
};

type Venue = Input['venue'];

const UBER = 'https://m.uber.com/ul/?action=setPickup';
const MAPS_DIRECTIONS = 'https://www.google.com/maps/dir/?api=1';

// Deep links only, no API (roadmap 08). Brackets in Uber's keys are literal, values are encoded.
function uberLink(direction: TransportDirection, venue: Venue): TransportLink {
  const end = direction === 'there' ? 'dropoff' : 'pickup';
  const place =
    `${end}[latitude]=${venue.lat}&${end}[longitude]=${venue.lng}` +
    `&${end}[nickname]=${encodeURIComponent(venue.name)}`;
  const start = direction === 'there' ? '&pickup=my_location' : '';
  return { provider: 'uber', primaryUrl: `${UBER}${start}&${place}` };
}

type MapsMode = 'transit' | 'bicycling';

function mapsLink(direction: TransportDirection, venue: Venue, mode: MapsMode): string {
  const end = direction === 'there' ? 'destination' : 'origin';
  const coordinates = `${end}=${venue.lat},${venue.lng}`;
  const placeId = isGooglePlaceId(venue.googlePlaceId)
    ? `&${end}_place_id=${encodeURIComponent(venue.googlePlaceId)}`
    : '';
  return `${MAPS_DIRECTIONS}&${coordinates}${placeId}&travelmode=${mode}`;
}

// Lime (scooters and e-bikes) operates in every launch city; the app has no deep link to a destination.
const LIME: TransportLink = {
  provider: 'lime',
  primaryUrl: 'lime://',
  fallbackUrl: 'https://www.li.me/',
};

const LOCAL_RIDE_APPS: Record<string, TransportLink> = {
  IT: {
    provider: 'freenow',
    primaryUrl: 'freenow://',
    fallbackUrl: 'https://www.free-now.com/it/',
  },
  ES: { provider: 'cabify', primaryUrl: 'cabify://', fallbackUrl: 'https://cabify.com/es' },
};

export function buildTransportLinks({ direction, venue, city }: Input): TransportLink[] {
  const taxi: TransportLink[] = city.taxiNumber
    ? [{ provider: 'taxi', primaryUrl: `tel:${city.taxiNumber.replace(/\s+/g, '')}` }]
    : [];
  const local = LOCAL_RIDE_APPS[city.country];
  return [
    ...taxi,
    uberLink(direction, venue),
    ...(local ? [local] : []),
    LIME,
    { provider: 'transit', primaryUrl: mapsLink(direction, venue, 'transit') },
    { provider: 'bike', primaryUrl: mapsLink(direction, venue, 'bicycling') },
  ];
}
