// Cover photos of the venues (accepted risk, docs/typical-apify.md). The links Google gives expire after a few weeks,
// so they are asked again regularly: same actor and same minimal input as scripts/lib/apifyInput.js.

export const PHOTOS_ACTOR = 'compass~crawler-google-places';
// Hard ceiling of one run, whatever the actor's price list says.
const MAX_RUN_USD = 1;
const PHOTO_HOST = 'googleusercontent.com';

// No reviews, image galleries, contacts or personal data.
const MINIMAL_OPTIONS = {
  language: 'en',
  maxReviews: 0,
  maxImages: 0,
  maxQuestions: 0,
  scrapeReviewsPersonalData: false,
  scrapeImageAuthors: false,
  scrapeContacts: false,
  includeWebResults: false,
  scrapeDirectories: false,
  scrapeTableReservationProvider: false,
};

export type PhotoRow = { google_place_id: string; image_url: string };

type RunOptions = { token: string; callbackUrl: string; key: string };

// Starts the actor without waiting: when the run ends Apify calls `callbackUrl` (venue-photos-apify). A run that
// timed out still has useful photos in its dataset.
export function buildPhotosRun(
  placeIds: string[],
  { token, callbackUrl, key }: RunOptions,
): { url: string; init: RequestInit } {
  const webhooks = btoa(
    JSON.stringify([
      {
        eventTypes: ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.TIMED_OUT'],
        requestUrl: callbackUrl,
        headersTemplate: JSON.stringify({ 'x-events-key': key }),
      },
    ]),
  );
  const query = new URLSearchParams({ webhooks, maxTotalChargeUsd: String(MAX_RUN_USD) });
  return {
    url: `https://api.apify.com/v2/acts/${PHOTOS_ACTOR}/runs?${query}`,
    init: {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...MINIMAL_OPTIONS, placeIds }),
    },
  };
}

function isGooglePhoto(value: unknown): value is string {
  if (typeof value !== 'string' || !URL.canParse(value)) return false;
  const url = new URL(value);
  const hostOk = url.hostname === PHOTO_HOST || url.hostname.endsWith(`.${PHOTO_HOST}`);
  return url.protocol === 'https:' && hostOk && url.username === '' && url.password === '';
}

// Only the place id and the main `imageUrl` are read, like scripts/lib/apifyTypical.js.
export function parsePhotoRows(items: unknown[]): PhotoRow[] {
  return items.flatMap((item) => {
    if (typeof item !== 'object' || item === null) return [];
    const { placeId, imageUrl } = item as { placeId?: unknown; imageUrl?: unknown };
    if (typeof placeId !== 'string' || placeId === '' || !isGooglePhoto(imageUrl)) return [];
    return [{ google_place_id: placeId, image_url: imageUrl }];
  });
}
