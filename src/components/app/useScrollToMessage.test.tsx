import { act, renderHook } from '@testing-library/react-native';
import type { RefObject } from 'react';
import type { FlatList } from 'react-native';

import { HIGHLIGHT_MS, useScrollToMessage } from './useScrollToMessage';

async function setup(keys: string[]) {
  const scrollToIndex = jest.fn();
  const listRef = { current: { scrollToIndex } as unknown as FlatList } as RefObject<FlatList>;
  const { result } = await renderHook(() => useScrollToMessage(listRef, keys));
  return { result, scrollToIndex };
}

describe('useScrollToMessage', () => {
  afterEach(() => jest.useRealTimers());

  it('scorre al messaggio presente nella lista e lo evidenzia per un attimo', async () => {
    const { result, scrollToIndex } = await setup(['c', 'b', 'a']);
    jest.useFakeTimers();
    await act(async () => result.current.scrollTo('b'));
    expect(scrollToIndex).toHaveBeenCalledWith(
      expect.objectContaining({ index: 1, animated: true }),
    );
    expect(result.current.highlightedId).toBe('b');
    await act(async () => {
      jest.advanceTimersByTime(HIGHLIGHT_MS);
    });
    expect(result.current.highlightedId).toBeNull();
  });

  it('se il messaggio non è caricato non fa nulla', async () => {
    const { result, scrollToIndex } = await setup(['c', 'a']);
    await act(async () => result.current.scrollTo('zzz'));
    expect(scrollToIndex).not.toHaveBeenCalled();
    expect(result.current.highlightedId).toBeNull();
  });
});
