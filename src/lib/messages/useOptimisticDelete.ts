import { useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query';

type WithId = { id: string };

// Deleting my own chat or DM message: it leaves the list at once; a server refusal puts the list back.
export function useOptimisticDelete<T extends WithId>(
  key: QueryKey,
  remove: (id: string) => Promise<void>,
) {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string, { previous: T[] | undefined }>({
    mutationFn: (id) => remove(id),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<T[]>(key);
      queryClient.setQueryData<T[]>(key, (current) => current?.filter((item) => item.id !== id));
      return { previous };
    },
    onError: (_error, _id, context) => queryClient.setQueryData(key, context?.previous),
  });
}

// Realtime DELETE events carry only the id: drop it from the list if it is there.
export const withoutMessage = <T extends WithId>(list: T[] | undefined, id: string) =>
  list?.filter((item) => item.id !== id);
