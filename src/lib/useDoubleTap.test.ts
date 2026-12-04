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
