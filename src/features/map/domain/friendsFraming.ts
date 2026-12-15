import type { LatLng } from '@/features/profile/domain/coarsen';

import type { MapLayers } from './mapLayers';
import type { MapRegion } from './region';

// Room around the outermost points, so a face is not cut by the edge of the screen.
const PADDING = 1.25;

// Where friends are going tonight: only venues the server listed with friends (accepted follows, principle 6).
export function friendPoints(layers: MapLayers): LatLng[] {
  return [...layers.hotSpots, ...layers.spots, ...layers.friendOnly]
    .filter((venue) => (venue.friendsCount ?? 0) > 0)
    .map((venue) => ({ lat: venue.lat, lng: venue.lng }));
}

const inside = (region: MapRegion, point: LatLng) =>
  Math.abs(point.lat - region.latitude) <= region.latitudeDelta / 2 &&
  Math.abs(point.lng - region.longitude) <= region.longitudeDelta / 2;

// Opening the map (Luca, Dec 2026): zoom OUT until every venue with friends is on screen. Never zooms in: the start
// view stays inside the result. null = nothing to change.
export function framingWithFriends(
  start: MapRegion,
  points: readonly LatLng[],
): { point: LatLng; delta: number } | null {
  if (points.every((point) => inside(start, point))) return null;
  const lats = [
    ...points.map((p) => p.lat),
    start.latitude - start.latitudeDelta / 2,
    start.latitude + start.latitudeDelta / 2,
  ];
  const lngs = [
    ...points.map((p) => p.lng),
    start.longitude - start.longitudeDelta / 2,
    start.longitude + start.longitudeDelta / 2,
  ];
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  return {
    point: { lat: (minLat + maxLat) / 2, lng: (minLng + maxLng) / 2 },
    delta: Math.max(maxLat - minLat, maxLng - minLng) * PADDING,
  };
}
