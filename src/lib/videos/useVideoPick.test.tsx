import { act, renderHook } from '@testing-library/react-native';

import { pickVideo } from './videos';
import { useVideoPick } from './useVideoPick';

jest.mock('./videos', () => ({ pickVideo: jest.fn() }));
const video = { uri: 'file:///clip.mp4', mimeType: 'video/mp4' as const };

describe('useVideoPick', () => {
  it('passa il video scelto', async () => {
    jest.mocked(pickVideo).mockResolvedValue({ status: 'picked', video });
    const onPicked = jest.fn();
    const { result } = await renderHook(() => useVideoPick(onPicked));
    await act(async () => result.current.pick());
    expect(onPicked).toHaveBeenCalledWith(video);
    expect(result.current.notice).toBeNull();
  });

  it('un video troppo grande non passa e lascia l’avviso', async () => {
    jest.mocked(pickVideo).mockResolvedValue({ status: 'tooBig' });
    const onPicked = jest.fn();
    const { result } = await renderHook(() => useVideoPick(onPicked));
    await act(async () => result.current.pick());
    expect(onPicked).not.toHaveBeenCalled();
    expect(result.current.notice).toBe('tooBig');
  });

  it('annullare non mostra avvisi', async () => {
    jest.mocked(pickVideo).mockResolvedValue({ status: 'cancelled' });
    const { result } = await renderHook(() => useVideoPick(jest.fn()));
    await act(async () => result.current.pick());
    expect(result.current.notice).toBeNull();
  });
});
