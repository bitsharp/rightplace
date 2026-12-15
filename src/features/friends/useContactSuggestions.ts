import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';

import { RpcError, type RpcErrorCode } from '@/lib/rpcError';

import {
  findFriendsFromContacts,
  refreshFriendsFromContacts,
  type ContactsResult,
} from './contacts';
import { useDefaultCountry } from './useDefaultCountry';

const codeOf = (error: Error | null): RpcErrorCode | null =>
  error ? (error instanceof RpcError ? error.code : 'UNKNOWN') : null;

// Suggestions live only in this hook's state: nothing from the address book is persisted.
// `find` asks for the permission (the button); `refresh` only re-runs a scan already allowed (tab focus).
export function useContactSuggestions() {
  const defaultCountry = useDefaultCountry();
  const [result, setResult] = useState<ContactsResult | null>(null);
  const search = useMutation({
    mutationFn: () => findFriendsFromContacts({ defaultCountry }),
    onSuccess: setResult,
  });
  const { mutate: refresh } = useMutation({
    mutationFn: () => refreshFriendsFromContacts({ defaultCountry }),
    onSuccess: (next) => {
      if (next) setResult(next);
    },
  });
  return {
    find: () => search.mutate(),
    // TanStack keeps `mutate` stable across renders, so the focus effect runs once per focus.
    refresh,
    loading: search.isPending,
    result,
    errorCode: codeOf(search.error),
  };
}
