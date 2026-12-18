import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook } from '@testing-library/react-native';
import * as Location from 'expo-location';
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { fakeSupabase } from '@/test/fakeSupabase';

import { usePrecisePosition, usePrecisePositionStore } from './precisePosition';

jest.mock('expo-location', () => ({
  getForegroundPermissionsAsync: jest.fn(),
  watchPositionAsync: jest.fn(),
  Accuracy: { High: 4 },
}));

const granted = (value: boolean) => ({ granted: value, status: value ? 'granted' : 'denied' });

describe('usePrecisePosition (Miro, dic 2026: "Tu" nel punto giusto)', () => {
  let appStateHandler: ((state: AppStateStatus) => void) | undefined;
  let emit: ((location: unknown) => void) | undefined;
  const remove = jest.fn();

  beforeEach(() => {
    usePrecisePositionStore.setState({ position: null });
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(granted(true) as never);
    jest.mocked(Location.watchPositionAsync).mockImplementation(async (_options, callback) => {
      emit = callback as (location: unknown) => void;
      return { remove };
    });
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      appStateHandler = handler;
      return { remove: jest.fn() };
    });
  });

  const flush = () => act(async () => Promise.resolve());

  it('con la posizione attiva segue il punto esatto, solo sul telefono', async () => {
    await renderHook(() => usePrecisePosition(true));
    await flush();
    expect(Location.watchPositionAsync).toHaveBeenCalledWith(
      expect.objectContaining({ accuracy: Location.Accuracy.High }),
      expect.any(Function),
    );
    await act(async () => emit?.({ coords: { latitude: 45.464123, longitude: 9.190145 } }));
    expect(usePrecisePositionStore.getState().position).toEqual({ lat: 45.464123, lng: 9.190145 });
    expect(fakeSupabase.rpc).not.toHaveBeenCalled();
  });

  it('il punto esatto non viene mai scritto su disco', async () => {
    await renderHook(() => usePrecisePosition(true));
    await flush();
    await act(async () => emit?.({ coords: { latitude: 45.464123, longitude: 9.190145 } }));
    const stored = await AsyncStorage.multiGet(await AsyncStorage.getAllKeys());
    expect(JSON.stringify(stored)).not.toContain('45.464123');
  });

  it('con la posizione spenta non legge nulla e dimentica il punto', async () => {
    usePrecisePositionStore.setState({ position: { lat: 1, lng: 2 } });
    await renderHook(() => usePrecisePosition(false));
    await flush();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
    expect(usePrecisePositionStore.getState().position).toBeNull();
  });

  it('senza permesso non legge nulla', async () => {
    jest.mocked(Location.getForegroundPermissionsAsync).mockResolvedValue(granted(false) as never);
    await renderHook(() => usePrecisePosition(true));
    await flush();
    expect(Location.watchPositionAsync).not.toHaveBeenCalled();
  });

  it('in background smette di seguire e dimentica il punto, poi riparte al ritorno', async () => {
    await renderHook(() => usePrecisePosition(true));
    await flush();
    await act(async () => emit?.({ coords: { latitude: 45.46, longitude: 9.19 } }));
    await act(async () => appStateHandler?.('background'));
    expect(remove).toHaveBeenCalled();
    expect(usePrecisePositionStore.getState().position).toBeNull();
    await act(async () => appStateHandler?.('active'));
    await flush();
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(2);
  });

  it('un secondo "active" non apre un secondo ascolto', async () => {
    await renderHook(() => usePrecisePosition(true));
    await flush();
    await act(async () => appStateHandler?.('active'));
    await flush();
    expect(Location.watchPositionAsync).toHaveBeenCalledTimes(1);
  });
});
