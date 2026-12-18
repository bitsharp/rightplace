import { act, renderHook, waitFor } from '@testing-library/react-native';

import { fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { useProfileVisibility } from './useProfileVisibility';

describe('useProfileVisibility (Miro, dic 2026)', () => {
  it('rende pubblico il profilo con set_profile_public', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: true, error: null });
    const { result } = await renderHook(() => useProfileVisibility('me', false), {
      wrapper: createQueryWrapper().Wrapper,
    });
    await act(async () => result.current.setPublic(true));
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_profile_public', { p_public: true });
    await waitFor(() => expect(result.current.isPublic).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it('se il salvataggio fallisce torna com’era e lo dice', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { message: 'boom', code: 'XX000' },
    });
    const { result } = await renderHook(() => useProfileVisibility('me', false), {
      wrapper: createQueryWrapper().Wrapper,
    });
    await act(async () => result.current.setPublic(true));
    await waitFor(() => expect(result.current.isPublic).toBe(false));
    expect(result.current.error).not.toBeNull();
  });
});
