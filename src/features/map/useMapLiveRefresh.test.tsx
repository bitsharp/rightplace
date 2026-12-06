import { renderHook } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { fakeChannels, fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { CITY_MAP_ROOT_KEY } from './hooks';
import { MAP_PING_DEBOUNCE_MS, useMapLiveRefresh } from './useMapLiveRefresh';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));

let appStateHandler: (state: AppStateStatus) => void = () => undefined;
const removeAppListener = jest.fn();

const setAppState = (state: AppStateStatus) =>
  Object.defineProperty(AppState, 'currentState', { value: state, configurable: true });

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useIsFocused).mockReturnValue(true);
  setAppState('active');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler;
    return { remove: removeAppListener };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function setup(userId: string | null = 'me') {
  const wrapper = createQueryWrapper();
  const invalidate = jest.spyOn(wrapper.client, 'invalidateQueries');
  const view = await renderHook(
    (props: { userId: string | null }) => useMapLiveRefresh(props.userId),
    {
      wrapper: wrapper.Wrapper,
      initialProps: { userId },
    },
  );
  return { ...wrapper, ...view, invalidate };
}

const ping = () => act(async () => fakeChannels[0]?.emitInsert({ id: 1, user_id: 'me' }));
const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

describe('useMapLiveRefresh', () => {
  it("ascolta solo i ping dell'utente corrente", async () => {
    await setup();
    expect(fakeChannels).toHaveLength(1);
    expect(fakeChannels[0]?.filters[0]).toMatchObject({
      event: 'INSERT',
      table: 'map_pings',
      filter: 'user_id=eq.me',
    });
  });

  it('ricarica le mappe dopo il debounce quando arriva un ping', async () => {
    const { invalidate } = await setup();
    await ping();
    expect(invalidate).not.toHaveBeenCalled();
    await wait(MAP_PING_DEBOUNCE_MS);
    expect(invalidate).toHaveBeenCalledTimes(1);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: CITY_MAP_ROOT_KEY });
  });

  it('più ping ravvicinati producono una sola ricarica', async () => {
    const { invalidate } = await setup();
    await ping();
    await wait(MAP_PING_DEBOUNCE_MS / 2);
    await ping();
    await wait(MAP_PING_DEBOUNCE_MS / 2);
    expect(invalidate).not.toHaveBeenCalled();
    await wait(MAP_PING_DEBOUNCE_MS);
    expect(invalidate).toHaveBeenCalledTimes(1);
  });

  it('non si iscrive quando la mappa non è a fuoco', async () => {
    jest.mocked(useIsFocused).mockReturnValue(false);
    await setup();
    expect(fakeSupabase.channel).not.toHaveBeenCalled();
  });

  it("non si iscrive con l'app in background", async () => {
    setAppState('background');
    await setup();
    expect(fakeSupabase.channel).not.toHaveBeenCalled();
  });

  it('non si iscrive senza sessione', async () => {
    await setup(null);
    expect(fakeSupabase.channel).not.toHaveBeenCalled();
  });

  it('si disiscrive quando la mappa perde il fuoco e annulla la ricarica in attesa', async () => {
    const { invalidate, rerender } = await setup();
    await ping();
    jest.mocked(useIsFocused).mockReturnValue(false);
    await rerender({ userId: 'me' });
    expect(fakeSupabase.removeChannel).toHaveBeenCalledWith(fakeChannels[0]);
    await wait(MAP_PING_DEBOUNCE_MS * 2);
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("si disiscrive quando l'app va in background e si riabbona al ritorno", async () => {
    await setup();
    await act(async () => appStateHandler('background'));
    expect(fakeSupabase.removeChannel).toHaveBeenCalledTimes(1);
    await act(async () => appStateHandler('active'));
    expect(fakeChannels).toHaveLength(2);
  });

  it('si disiscrive al logout', async () => {
    const { rerender } = await setup();
    await rerender({ userId: null });
    expect(fakeSupabase.removeChannel).toHaveBeenCalledWith(fakeChannels[0]);
  });

  it('se la tabella non esiste ancora scrive un log e non si rompe', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    await setup();
    await act(async () => fakeChannels[0]?.emitStatus('CHANNEL_ERROR'));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(fakeSupabase.channel).toHaveBeenCalledTimes(1);
  });
});
