import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { rpcErrorCodeOf, type RpcErrorCode } from '@/lib/rpcError';

import { myProfileKey } from '../hooks';
import { PROFILE_SUMMARY_ROOT_KEY } from '../summary/keys';
import { setProfilePublic } from './api';

// "Profilo pubblico": saved as soon as the switch moves, back where it was if the save fails.
export function useProfileVisibility(userId: string, initial: boolean) {
  const queryClient = useQueryClient();
  const [isPublic, setIsPublic] = useState(initial);
  const [error, setError] = useState<RpcErrorCode | null>(null);
  const change = async (next: boolean) => {
    setIsPublic(next);
    try {
      await setProfilePublic(next);
      setError(null);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: myProfileKey(userId) }),
        queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_ROOT_KEY }),
      ]);
    } catch (failure) {
      setIsPublic(!next);
      setError(rpcErrorCodeOf(failure) ?? 'UNKNOWN');
    }
  };
  return { isPublic, error, setPublic: (next: boolean) => void change(next) };
}
