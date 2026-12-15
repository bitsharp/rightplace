import { act, renderHook, waitFor } from '@testing-library/react-native';

import { createQueryWrapper } from '@/test/queryWrapper';

import type { Person } from './api';
import { findFriendsFromContacts, refreshFriendsFromContacts } from './contacts';
import { useContactSuggestions } from './useContactSuggestions';

jest.mock('./useDefaultCountry', () => ({ useDefaultCountry: () => 'IT' }));
jest.mock('./contacts', () => ({
  findFriendsFromContacts: jest.fn(),
  refreshFriendsFromContacts: jest.fn(),
}));

const person = (userId: string): Person => ({
  userId,
  handle: `h.${userId}`,
  ageBand: '18-24',
  gender: 'female',
  isCreator: false,
});

async function setup() {
  const { Wrapper } = createQueryWrapper();
  return renderHook(() => useContactSuggestions(), { wrapper: Wrapper });
}

describe('useContactSuggestions', () => {
  beforeEach(() => jest.clearAllMocks());

  it('il refresh mostra chi si è iscritto dopo la prima ricerca', async () => {
    jest.mocked(findFriendsFromContacts).mockResolvedValue({ status: 'ok', matches: [] });
    jest
      .mocked(refreshFriendsFromContacts)
      .mockResolvedValue({ status: 'ok', matches: [person('nuovo')] });
    const { result } = await setup();
    await act(async () => result.current.find());
    await waitFor(() => expect(result.current.result).toEqual({ status: 'ok', matches: [] }));
    await act(async () => result.current.refresh());
    await waitFor(() =>
      expect(result.current.result).toEqual({ status: 'ok', matches: [person('nuovo')] }),
    );
  });

  it('un refresh senza permesso lascia il risultato com’era', async () => {
    jest
      .mocked(findFriendsFromContacts)
      .mockResolvedValue({ status: 'ok', matches: [person('a')] });
    jest.mocked(refreshFriendsFromContacts).mockResolvedValue(null);
    const { result } = await setup();
    await act(async () => result.current.find());
    await waitFor(() => expect(result.current.result).not.toBeNull());
    await act(async () => result.current.refresh());
    await waitFor(() => expect(refreshFriendsFromContacts).toHaveBeenCalled());
    expect(result.current.result).toEqual({ status: 'ok', matches: [person('a')] });
  });

  it('il refresh resta la stessa funzione tra un render e l’altro', async () => {
    const { result, rerender } = await setup();
    const first = result.current.refresh;
    await rerender({});
    expect(result.current.refresh).toBe(first);
  });
});
