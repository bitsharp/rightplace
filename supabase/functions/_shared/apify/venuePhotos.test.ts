import { assertEquals } from 'jsr:@std/assert@1';
import { buildPhotosRun, parsePhotoRows } from './venuePhotos.ts';

Deno.test('la run parte con i soli place id, un tetto di spesa e il webhook con la chiave', () => {
  const { url, init } = buildPhotosRun(['a', 'b'], {
    token: 'tok',
    callbackUrl: 'https://p.supabase.co/functions/v1/venue-photos-apify',
    key: 'segreta',
  });
  const parsed = new URL(url);
  assertEquals(parsed.pathname, '/v2/acts/compass~crawler-google-places/runs');
  assertEquals(parsed.searchParams.get('maxTotalChargeUsd'), '1');
  assertEquals(url.includes('tok'), false);
  const [webhook] = JSON.parse(atob(parsed.searchParams.get('webhooks') ?? ''));
  assertEquals(webhook.requestUrl, 'https://p.supabase.co/functions/v1/venue-photos-apify');
  assertEquals(JSON.parse(webhook.headersTemplate), { 'x-events-key': 'segreta' });
  const input = JSON.parse(String(init.body));
  assertEquals(input.placeIds, ['a', 'b']);
  assertEquals([input.maxImages, input.maxReviews], [0, 0]);
});

Deno.test('tiene solo place id e foto https di googleusercontent.com', () => {
  const good = 'https://lh3.googleusercontent.com/p/abc=w800';
  assertEquals(
    parsePhotoRows([
      { placeId: 'a', imageUrl: good, title: 'x', reviews: [1] },
      { placeId: 'b' },
      { placeId: 'c', imageUrl: 'http://lh3.googleusercontent.com/p/abc' },
      { placeId: 'd', imageUrl: 'https://googleusercontent.com.evil.example/p' },
      { placeId: 'e', imageUrl: 'https://u@lh3.googleusercontent.com/p' },
      { placeId: 'f', imageUrl: 'non un url' },
      { imageUrl: good },
      null,
      'x',
    ]),
    [{ google_place_id: 'a', image_url: good }],
  );
});
