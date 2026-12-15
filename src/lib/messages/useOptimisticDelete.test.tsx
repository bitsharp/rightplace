import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import { useOptimisticDelete } from './useOptimisticDelete';

const KEY = ['messages', 'r1'] as const;
const list = [{ id: 'a' }, { id: 'b' }];

async function setup(remove: (id: string) => Promise<void>) {
  const { client, Wrapper } = createQueryWrapper();
  client.setQueryData(KEY, list);
  const hook = await renderHook(() => useOptimisticDelete(KEY, remove), { wrapper: Wrapper });
  return { client, ...hook };
}

describe('useOptimisticDelete', () => {
  it('toglie subito il messaggio dalla lista e chiama il server', async () => {
    const remove = jest.fn().mockResolvedValue(undefined);
    const { client, result } = await setup(remove);
    await act(async () => result.current.mutate('a'));
    expect(client.getQueryData(KEY)).toEqual([{ id: 'b' }]);
    expect(remove).toHaveBeenCalledWith('a');
  });

  it('se il server rifiuta rimette la lista com’era e segnala l’errore', async () => {
    const remove = jest.fn().mockRejectedValue(new Error('boom'));
    const { client, result } = await setup(remove);
    await act(async () => result.current.mutate('a'));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(client.getQueryData(KEY)).toEqual(list);
  });
});
