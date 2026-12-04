import { useMutation, useQueryClient } from '@tanstack/react-query';

import { RpcError, type RpcErrorCode } from '@/lib/rpcError';

import { PROFILE_SUMMARY_ROOT_KEY } from '../summary/keys';
import { setMyBio } from './api';

export function useSaveBio() {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: setMyBio,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: PROFILE_SUMMARY_ROOT_KEY }),
  });
  const error: RpcErrorCode | null = mutation.isError
    ? mutation.error instanceof RpcError
      ? mutation.error.code
      : 'UNKNOWN'
    : null;
  return {
    save: mutation.mutate,
    isSaving: mutation.isPending,
    saved: mutation.isSuccess,
    error,
    reset: mutation.reset,
  };
}
