import * as Location from 'expo-location';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import type { LatLng } from './domain/coarsen';

// Luca, Dec 2026 (Miro: "la posizione sulla mappa non è segnata nel punto giusto"): the "Tu" marker shows the
// exact point, for the user only and only while the app is open. It lives in memory, is never persisted and never
// leaves the phone: the server still gets only the ~500 m cell (location.ts, principle 3).
export const usePrecisePositionStore = create<{ position: LatLng | null }>()(() => ({
  position: null,
}));

const forget = () => usePrecisePositionStore.setState({ position: null });

// Metres the user must move before the marker moves: steady on screen, light on the battery.
const DISTANCE_INTERVAL_M = 10;

async function startWatching(): Promise<Location.LocationSubscription | null> {
  const { granted } = await Location.getForegroundPermissionsAsync();
  if (!granted) return null;
  return Location.watchPositionAsync(
    { accuracy: Location.Accuracy.High, distanceInterval: DISTANCE_INTERVAL_M },
    ({ coords }) =>
      usePrecisePositionStore.setState({
        position: { lat: coords.latitude, lng: coords.longitude },
      }),
  );
}

// Foreground only (when-in-use permission): the watch stops and the point is forgotten as soon as the app leaves the
// screen or the location toggle goes off.
export function usePrecisePosition(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) {
      forget();
      return;
    }
    let subscription: Location.LocationSubscription | null = null;
    let active = false;
    const start = () => {
      if (active) return;
      active = true;
      startWatching()
        .then((watch) => {
          if (active) subscription = watch;
          else watch?.remove();
        })
        .catch((error: unknown) => console.warn('Posizione precisa non disponibile', error));
    };
    const stop = () => {
      active = false;
      subscription?.remove();
      subscription = null;
      forget();
    };
    start();
    const appState = AppState.addEventListener('change', (state) =>
      state === 'active' ? start() : stop(),
    );
    return () => {
      stop();
      appState.remove();
    };
  }, [enabled]);
}
