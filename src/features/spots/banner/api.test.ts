import { RpcError } from '@/lib/rpcError';
import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';

import { fetchSpotBannerUrl, uploadAndSetSpotBanner } from './api';

jest.mock('@/lib/photos/photos', () => ({
  uploadPhoto: jest.fn(async () => 'user-1/11111111-2222-4333-8444-555555555555.jpg'),
}));

const invoke = fakeSupabase.functions.invoke;

describe('fetchSpotBannerUrl', () => {
  it('chiede alla Edge Function il solo id dello spot e restituisce l’URL firmato', async () => {
    invoke.mockResolvedValueOnce({
      data: { urls: [{ venueId: 's1', url: 'https://signed.test/s1' }] },
      error: null,
    });
    await expect(fetchSpotBannerUrl('s1')).resolves.toBe('https://signed.test/s1');
    expect(invoke).toHaveBeenCalledWith('spot-banner-urls', { body: { venueIds: ['s1'] } });
  });

  it('senza banner visibile per me restituisce null', async () => {
    invoke.mockResolvedValueOnce({ data: { urls: [] }, error: null });
    await expect(fetchSpotBannerUrl('s1')).resolves.toBeNull();
  });

  it('un errore della Edge Function diventa un RpcError', async () => {
    invoke.mockResolvedValueOnce({ data: null, error: { message: 'boom' } });
    await expect(fetchSpotBannerUrl('s1')).rejects.toBeInstanceOf(RpcError);
  });
});

describe('uploadAndSetSpotBanner', () => {
  it('carica il file nel bucket degli spot e poi lo collega con set_spot_banner', async () => {
    setFakeRpc({ set_spot_banner: null });
    await uploadAndSetSpotBanner({
      userId: 'user-1',
      venueId: 's1',
      cleanUri: 'file:///clean.jpg',
    });
    const { uploadPhoto } = jest.requireMock('@/lib/photos/photos') as { uploadPhoto: jest.Mock };
    expect(uploadPhoto).toHaveBeenCalledWith('spot-banners', 'user-1', 'file:///clean.jpg');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_spot_banner', {
      p_venue_id: 's1',
      p_path: 'user-1/11111111-2222-4333-8444-555555555555.jpg',
    });
  });
});
