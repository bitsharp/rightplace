import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { fakeSupabase } from '@/test/fakeSupabase';

import { useVibeEvent } from './useVibeEvent';

const event = {
  title: 'Techno night',
  url: 'https://www.vibeevents.it/eventi/e1',
  category: 'Clubbing',
  vibe: null,
  imageUrl: null,
  date: null,
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useVibeEvent', () => {
  const original = process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED;
  afterEach(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED;
    else process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED = original;
  });

  it('con il flag spento non chiede nulla (manca ancora l’ok di Vibe Events)', async () => {
    delete process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED;
    const { result } = await renderHook(() => useVibeEvent('v1', false), { wrapper });
    expect(result.current.data).toBeUndefined();
    expect(fakeSupabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('per uno spot non chiede mai nulla', async () => {
    process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED = 'true';
    await renderHook(() => useVibeEvent('v1', true), { wrapper });
    expect(fakeSupabase.functions.invoke).not.toHaveBeenCalled();
  });

  it('con il flag acceso porta la serata del locale', async () => {
    process.env.EXPO_PUBLIC_VIBE_EVENTS_ENABLED = 'true';
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: { event }, error: null });
    const { result } = await renderHook(() => useVibeEvent('v1', false), { wrapper });
    await waitFor(() => expect(result.current.data).toEqual(event));
  });
});
