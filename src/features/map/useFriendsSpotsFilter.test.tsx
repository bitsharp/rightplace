import { act, renderHook } from '@testing-library/react-native';

import type { MapContent } from './domain/friendsSpotsFilter';
import { useFriendsSpotsFilter } from './useFriendsSpotsFilter';

const content: MapContent = {
  layers: { hotSpots: [], spots: [], friendOnly: [], friendVenues: [] },
  eventSpots: [],
  xceedSpots: [{ lat: 45.46, lng: 9.19 } as MapContent['xceedSpots'][number]],
  carousel: [],
};

describe('useFriendsSpotsFilter', () => {
  it('parte spento e lascia la mappa intera, senza avviso', async () => {
    const { result } = await renderHook(() => useFriendsSpotsFilter(content));
    expect(result.current.filter).toMatchObject({ on: false, empty: false });
    expect(result.current.shown).toEqual(content);
  });

  it('acceso filtra e avvisa se non resta nessun locale; un secondo tocco torna alla mappa intera', async () => {
    const { result } = await renderHook(() => useFriendsSpotsFilter(content));
    await act(async () => result.current.filter.toggle());
    expect(result.current.filter).toMatchObject({ on: true, empty: true });
    expect(result.current.shown.xceedSpots).toEqual([]);
    await act(async () => result.current.filter.toggle());
    expect(result.current.shown).toEqual(content);
  });
});
