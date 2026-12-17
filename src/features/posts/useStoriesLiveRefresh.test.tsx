import { renderHook } from '@testing-library/react-native';
import { useIsFocused } from 'expo-router';
import { act } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import { STORIES_KEY } from './keys';
import { STORIES_REFETCH_MS, useStoriesLiveRefresh } from './useStoriesLiveRefresh';

jest.mock('expo-router', () => ({ useIsFocused: jest.fn() }));

let appStateHandler: (state: AppStateStatus) => void = () => undefined;

beforeEach(() => {
  jest.useFakeTimers();
  jest.mocked(useIsFocused).mockReturnValue(true);
  Object.defineProperty(AppState, 'currentState', { value: 'active', configurable: true });
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appStateHandler = handler;
    return { remove: jest.fn() };
  });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function setup() {
  const wrapper = createQueryWrapper();
  const invalidate = jest.spyOn(wrapper.client, 'invalidateQueries');
  const view = await renderHook(() => useStoriesLiveRefresh(), { wrapper: wrapper.Wrapper });
  const storyReloads = () =>
    invalidate.mock.calls.filter(([filters]) => filters?.queryKey === STORIES_KEY).length;
  return { ...view, storyReloads };
}

describe('useStoriesLiveRefresh', () => {
  it('ricarica le storie ogni 60 secondi mentre il Feed è davanti', async () => {
    expect(STORIES_REFETCH_MS).toBe(60_000);
    const { storyReloads } = await setup();
    expect(storyReloads()).toBe(0);
    await act(async () => jest.advanceTimersByTime(STORIES_REFETCH_MS * 2));
    expect(storyReloads()).toBe(2);
  });

  it('non ricarica quando il Feed non è davanti', async () => {
    jest.mocked(useIsFocused).mockReturnValue(false);
    const { storyReloads } = await setup();
    await act(async () => jest.advanceTimersByTime(STORIES_REFETCH_MS * 3));
    expect(storyReloads()).toBe(0);
  });

  it('ricarica subito quando si torna sul Feed', async () => {
    jest.mocked(useIsFocused).mockReturnValue(false);
    const { rerender, storyReloads } = await setup();
    jest.mocked(useIsFocused).mockReturnValue(true);
    await rerender({});
    expect(storyReloads()).toBe(1);
  });

  it('si ferma in background e ricarica quando l’app torna in primo piano', async () => {
    const { storyReloads } = await setup();
    await act(async () => appStateHandler('background'));
    await act(async () => jest.advanceTimersByTime(STORIES_REFETCH_MS * 3));
    expect(storyReloads()).toBe(0);
    await act(async () => appStateHandler('active'));
    expect(storyReloads()).toBe(1);
  });

  it('refresh ricarica le storie a richiesta (trascina per aggiornare)', async () => {
    const { result, storyReloads } = await setup();
    await act(async () => result.current.refresh());
    expect(storyReloads()).toBe(1);
  });
});
