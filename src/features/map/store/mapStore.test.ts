import AsyncStorage from '@react-native-async-storage/async-storage';

import { MAP_STORE_KEY, resetMapStore, useMapStore } from './mapStore';

const save = (state: object, version: number) =>
  AsyncStorage.setItem(MAP_STORE_KEY, JSON.stringify({ state, version }));

describe('mapStore', () => {
  it('parte con la città in automatico e nessuna scelta di vista', () => {
    expect(useMapStore.getState()).toMatchObject({ cityPreference: 'auto' });
    expect(useMapStore.getState()).not.toHaveProperty('view');
    expect(useMapStore.getState()).not.toHaveProperty('defaultView');
  });

  it('uno stato salvato con la vecchia preferenza di vista la scarta e tiene la città', async () => {
    await save({ defaultView: 'friends', cityPreference: 'las-palmas' }, 3);
    await useMapStore.persist.rehydrate();
    expect(useMapStore.getState()).toMatchObject({ cityPreference: 'las-palmas' });
    expect(useMapStore.getState()).not.toHaveProperty('defaultView');
    expect(useMapStore.getState()).not.toHaveProperty('view');
  });

  it('uno stato ancora più vecchio con la vista salvata la scarta e tiene la città', async () => {
    await save({ view: 'friends', cityPreference: 'las-palmas' }, 2);
    await useMapStore.persist.rehydrate();
    expect(useMapStore.getState()).toMatchObject({ cityPreference: 'las-palmas' });
    expect(useMapStore.getState()).not.toHaveProperty('view');
  });

  it('un vecchio citySlug salvato torna in automatico (non era distinguibile da una scelta)', async () => {
    await save({ view: 'friends', citySlug: 'las-palmas' }, 0);
    await useMapStore.persist.rehydrate();
    expect(useMapStore.getState()).toMatchObject({ cityPreference: 'auto' });
    expect(useMapStore.getState()).not.toHaveProperty('citySlug');
  });

  it('su disco finisce solo la città, non le funzioni', async () => {
    useMapStore.getState().setCityPreference('las-palmas');
    await new Promise<void>((resolve) => setImmediate(resolve));
    const saved = JSON.parse((await AsyncStorage.getItem(MAP_STORE_KEY)) ?? '{}');
    expect(saved.state).toEqual({ cityPreference: 'las-palmas' });
    expect(saved.version).toBe(4);
  });

  it('resetMapStore riporta la città in automatico', () => {
    useMapStore.getState().setCityPreference('las-palmas');
    resetMapStore();
    expect(useMapStore.getState()).toMatchObject({ cityPreference: 'auto' });
  });
});
