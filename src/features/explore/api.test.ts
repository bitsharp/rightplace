import { fakeSupabase } from '@/test/fakeSupabase';

import {
  fetchExternalEvents,
  fetchVenueGrid,
  fetchVenuePostsPage,
  markVenueSeen,
  VENUE_POSTS_PAGE_SIZE,
} from './api';

const respondWith = (data: unknown, error: unknown = null) =>
  fakeSupabase.rpc.mockResolvedValueOnce({ data, error });

const gridRow = {
  venue_id: 'v1',
  name: 'Arena',
  kind: 'club',
  post_count: 3,
  new_count: 2,
  last_post_at: '2026-12-19T05:00:00+00:00',
  cover_post_id: 'p1',
  cover_photo_url: null,
};

describe('explore api', () => {
  it('legge la griglia dei locali della città', async () => {
    respondWith([gridRow]);
    await expect(fetchVenueGrid('milano')).resolves.toEqual([
      {
        venueId: 'v1',
        name: 'Arena',
        kind: 'club',
        postCount: 3,
        newCount: 2,
        lastPostAt: '2026-12-19T05:00:00+00:00',
        coverPostId: 'p1',
        coverPhotoUrl: null,
      },
    ]);
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_venue_feed_grid', { p_city_slug: 'milano' });
  });

  it('chiede i post di un locale a pagine, dal più recente', async () => {
    respondWith([]);
    await fetchVenuePostsPage('v1', { beforeVisible: '2026-12-19T05:00:00Z', beforeId: 'p9' });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_venue_posts', {
      p_venue_id: 'v1',
      p_before_visible: '2026-12-19T05:00:00Z',
      p_before_id: 'p9',
      p_limit: VENUE_POSTS_PAGE_SIZE,
    });
  });

  it('segna il locale come visto', async () => {
    respondWith(null);
    await markVenueSeen('v1');
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('mark_venue_feed_seen', { p_venue_id: 'v1' });
  });

  it('legge le serate Xceed della città', async () => {
    respondWith([
      {
        event_id: 'e1',
        title: 'Friday',
        venue_name: 'Arena',
        venue_id: null,
        starts_at: '2026-12-19T22:00:00+00:00',
        ends_at: null,
        image_url: 'https://i/x.jpg',
        url: 'https://xceed.me/e',
        source: 'xceed',
      },
    ]);
    await expect(fetchExternalEvents('milano')).resolves.toEqual([
      {
        eventId: 'e1',
        title: 'Friday',
        venueName: 'Arena',
        venueId: null,
        startsAt: '2026-12-19T22:00:00+00:00',
        endsAt: null,
        imageUrl: 'https://i/x.jpg',
        url: 'https://xceed.me/e',
        genres: [],
        lineup: [],
        about: null,
        lat: null,
        lng: null,
      },
    ]);
  });

  it('legge anche il tipo di serata e il punto dove disegnarla', async () => {
    respondWith([
      {
        event_id: 'e1',
        title: 'Friday',
        venue_name: 'Arena',
        venue_id: 'v1',
        starts_at: '2026-12-19T22:00:00+00:00',
        ends_at: null,
        image_url: null,
        url: 'https://xceed.me/e',
        source: 'xceed',
        genres: ['Techno'],
        lineup: ['Anna'],
        about: 'Lunga',
        lat: 45.4,
        lng: 9.1,
      },
    ]);
    const [event] = await fetchExternalEvents('milano');
    expect(event).toMatchObject({
      genres: ['Techno'],
      lineup: ['Anna'],
      about: 'Lunga',
      lat: 45.4,
      lng: 9.1,
    });
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('get_external_events', {
      p_city_slug: 'milano',
      p_limit: 100,
    });
  });
});
