import { fakeSupabase } from '@/test/fakeSupabase';

import { fetchVibeEvent } from './api';

const event = {
  title: 'Techno night',
  url: 'https://www.vibeevents.it/eventi/e1',
  category: 'Clubbing',
  vibe: 'Techno',
  imageUrl: 'https://cdn.vibeevents.it/e1.jpg',
  date: 'sabato 20 dicembre',
};

describe('fetchVibeEvent', () => {
  it('chiede la serata alla Edge Function con l’id del locale', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: { event }, error: null });
    await expect(fetchVibeEvent('v1')).resolves.toEqual(event);
    expect(fakeSupabase.functions.invoke).toHaveBeenCalledWith('venue-vibe-events', {
      body: { venueId: 'v1' },
    });
  });

  it('nessuna serata: null', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: { event: null }, error: null });
    await expect(fetchVibeEvent('v1')).resolves.toBeNull();
  });

  it('scarta un link o una foto che non sono https', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({
      data: { event: { ...event, imageUrl: 'http://x/y.jpg' } },
      error: null,
    });
    await expect(fetchVibeEvent('v1')).rejects.toThrow();
  });

  it('un errore della funzione è un errore', async () => {
    fakeSupabase.functions.invoke.mockResolvedValueOnce({ data: null, error: new Error('x') });
    await expect(fetchVibeEvent('v1')).rejects.toThrow('venue-vibe-events failed');
  });
});
