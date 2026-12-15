import { act, renderHook, waitFor } from '@testing-library/react-native';

import { pickPhoto, preparePhoto } from '@/lib/photos/photos';
import { fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { useBannerPicker, useSpotBannerUrl } from './hooks';

jest.mock('@/lib/photos/photos', () => ({
  pickPhoto: jest.fn(),
  preparePhoto: jest.fn(async () => 'file:///clean.jpg'),
  uploadPhoto: jest.fn(),
}));

const picked = { status: 'picked', photo: { uri: 'file:///raw.jpg', width: 10, height: 10 } };

describe('useBannerPicker', () => {
  it('scelta una foto tiene solo la copia pulita (senza EXIF)', async () => {
    jest.mocked(pickPhoto).mockResolvedValueOnce(picked as never);
    const { result } = await renderHook(() => useBannerPicker());
    await act(() => result.current.pick());
    expect(pickPhoto).toHaveBeenCalledWith('library');
    expect(preparePhoto).toHaveBeenCalledWith(picked.photo);
    expect(result.current.uri).toBe('file:///clean.jpg');
    await act(async () => result.current.remove());
    expect(result.current.uri).toBeNull();
  });

  it('annullare non cambia nulla; un errore lo segnala', async () => {
    jest.mocked(pickPhoto).mockResolvedValueOnce({ status: 'cancelled' });
    const { result } = await renderHook(() => useBannerPicker());
    await act(() => result.current.pick());
    expect(result.current.uri).toBeNull();
    expect(result.current.failed).toBe(false);
    jest.mocked(pickPhoto).mockRejectedValueOnce(new Error('boom'));
    await act(() => result.current.pick());
    expect(result.current.failed).toBe(true);
  });
});

describe('useSpotBannerUrl', () => {
  it('senza spot non chiede nulla', async () => {
    const { Wrapper } = createQueryWrapper();
    await renderHook(() => useSpotBannerUrl(undefined), { wrapper: Wrapper });
    expect(fakeSupabase.functions.invoke).not.toHaveBeenCalledWith(
      'spot-banner-urls',
      expect.anything(),
    );
  });

  it('con uno spot restituisce l’URL firmato', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({
      data: { urls: [{ venueId: 's1', url: 'https://signed.test/s1' }] },
      error: null,
    });
    const { Wrapper } = createQueryWrapper();
    const { result } = await renderHook(() => useSpotBannerUrl('s1'), { wrapper: Wrapper });
    await waitFor(() => expect(result.current.data).toBe('https://signed.test/s1'));
  });
});
