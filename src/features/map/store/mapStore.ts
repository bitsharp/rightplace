import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { AUTO_CITY, type CityPreference } from '../domain/cityChoice';

type MapState = {
  // 'auto' (default) or the slug the user chose. The city actually shown comes from
  // useCurrentCity(): nobody reads this field directly.
  cityPreference: CityPreference;
  setCityPreference: (cityPreference: CityPreference) => void;
};

export const MAP_STORE_KEY = 'rightplace.map';
const STORE_VERSION = 4;

type Persisted = { cityPreference?: CityPreference } | null;
type PersistedState = Pick<MapState, 'cityPreference'>;

// v0 persisted `citySlug`, which was also the default 'milano' nobody had chosen: it cannot be told
// apart from a real choice, so v0 goes back to automatic city.
// v4 dropped the Mappe/Amici view (and its "Mappa all'avvio" preference): only the city is kept.
function migrateMapState(persisted: unknown, version: number): PersistedState {
  const saved = persisted as Persisted;
  return { cityPreference: version === 0 ? AUTO_CITY : (saved?.cityPreference ?? AUTO_CITY) };
}

// UI preferences only.
export const useMapStore = create<MapState>()(
  persist(
    (set) => ({
      cityPreference: AUTO_CITY,
      setCityPreference: (cityPreference) => set({ cityPreference }),
    }),
    {
      name: MAP_STORE_KEY,
      version: STORE_VERSION,
      migrate: migrateMapState,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ cityPreference }) => ({ cityPreference }),
    },
  ),
);

export function resetMapStore(): void {
  useMapStore.setState({ cityPreference: AUTO_CITY });
}
