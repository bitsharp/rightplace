import { renderHook } from '@testing-library/react-native';

import { useDoubleTap } from './useDoubleTap';

describe('useDoubleTap', () => {
  afterEach(() => jest.restoreAllMocks());

  it('due tocchi ravvicinati chiamano il doppio tocco una volta', async () => {
    const now = jest.spyOn(Date, 'now');
    const onDouble = jest.fn();
    const { result } = await renderHook(() => useDoubleTap(onDouble));
    now.mockReturnValue(1000);
    result.current();
    now.mockReturnValue(1200);
    result.current();
    expect(onDouble).toHaveBeenCalledTimes(1);
  });

  it('il terzo tocco ricomincia il conteggio', async () => {
    const now = jest.spyOn(Date, 'now');
    const onDouble = jest.fn();
    const { result } = await renderHook(() => useDoubleTap(onDouble));
    now.mockReturnValue(1000);
    result.current();
    now.mockReturnValue(1100);
    result.current();
    now.mockReturnValue(1200);
    result.current();
    expect(onDouble).toHaveBeenCalledTimes(1);
  });

  it('due tocchi lontani non sono un doppio tocco, il singolo viene comunque segnalato', async () => {
    const now = jest.spyOn(Date, 'now');
    const onDouble = jest.fn();
    const onSingle = jest.fn();
    const { result } = await renderHook(() => useDoubleTap(onDouble, onSingle));
    now.mockReturnValue(1000);
    result.current();
    now.mockReturnValue(2000);
    result.current();
    expect(onDouble).not.toHaveBeenCalled();
    expect(onSingle).toHaveBeenCalledTimes(2);
  });
});

describe('useDoubleTap con singolo ritardato', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('un tocco solo parte dopo la finestra del doppio tocco', async () => {
    const onSingle = jest.fn();
    const { result } = await renderHook(() => useDoubleTap(jest.fn(), onSingle, true));
    result.current();
    expect(onSingle).not.toHaveBeenCalled();
    jest.advanceTimersByTime(300);
    expect(onSingle).toHaveBeenCalledTimes(1);
  });

  it('due tocchi ravvicinati sono solo il doppio tocco: il singolo non parte', async () => {
    const onDouble = jest.fn();
    const onSingle = jest.fn();
    const { result } = await renderHook(() => useDoubleTap(onDouble, onSingle, true));
    result.current();
    jest.advanceTimersByTime(150);
    result.current();
    jest.advanceTimersByTime(1000);
    expect(onDouble).toHaveBeenCalledTimes(1);
    expect(onSingle).not.toHaveBeenCalled();
  });

  it('smontando il componente il singolo in attesa non parte', async () => {
    const onSingle = jest.fn();
    const { result, unmount } = await renderHook(() => useDoubleTap(jest.fn(), onSingle, true));
    result.current();
    await unmount();
    jest.advanceTimersByTime(1000);
    expect(onSingle).not.toHaveBeenCalled();
  });
});
