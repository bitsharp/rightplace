// Items of the Apify actor hypebridge/xceed-events-scraper (Dec 2026). Only public event data is read: name, link,
// times, venue name and coordinates (to find the city and the venue), one image link, and (Dec 20, Luca: the type of
// night in the venue page) music genres, the names of the line-up and a short description. Prices, offers and anything
// else are ignored. The image field is not documented by the actor, so a few usual names are tried.
export type ExternalEventRow = {
  url: string;
  title: string;
  venue_name: string | null;
  starts_at: string;
  ends_at: string | null;
  image_url: string | null;
  lat: number | null;
  lng: number | null;
  // The actor leaves the coordinates empty unless it opens each event page: the city slug is always there.
  city_slug: string | null;
  genres: string[];
  lineup: string[];
  about: string | null;
};

const MAX_GENRES = 6;
const MAX_LINEUP = 12;
const MAX_ABOUT = 600;
const MAX_NAME = 80;

type Item = Record<string, unknown>;

const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null;
const text = (value: unknown): string | null =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null;
const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const IMAGE_FIELDS = [
  'coverUrl',
  'imageUrl',
  'image',
  'coverImage',
  'poster',
  'flyer',
  'images',
] as const;

function imageOf(value: unknown): string | null {
  if (Array.isArray(value)) return imageOf(value[0]);
  if (isItem(value)) return text(value.url) ?? text(value.src);
  const link = text(value);
  return link?.startsWith('https://') ? link : null;
}

const CITY_SLUG = /^[a-z0-9-]{1,60}$/;
const citySlug = (value: unknown): string | null => {
  const slug = text(value);
  return slug !== null && CITY_SLUG.test(slug) ? slug : null;
};

function firstImage(item: Item): string | null {
  for (const field of IMAGE_FIELDS) {
    const image = imageOf(item[field]);
    if (image) return image;
  }
  return null;
}

// Strings or {name} objects, trimmed, without duplicates, at most `max`.
function names(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const found = value.map((entry) => (isItem(entry) ? text(entry.name) : text(entry)));
  const unique = [...new Set(found.filter((name): name is string => name !== null))];
  return unique.map((name) => name.slice(0, MAX_NAME)).slice(0, max);
}

// The description can carry HTML: only its text, on one paragraph.
function plainText(value: unknown): string | null {
  const raw = text(value);
  if (!raw) return null;
  const clean = raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean === '' ? null : clean.slice(0, MAX_ABOUT);
}

function toRow(item: Item): ExternalEventRow | null {
  if (item.type !== undefined && item.type !== 'event') return null;
  const url = text(item.url);
  const title = text(item.name);
  const startsAt = text(item.startsAt);
  if (!url || !title || !startsAt) return null;
  const venue = isItem(item.venue) ? item.venue : {};
  return {
    url,
    title,
    venue_name: text(venue.name),
    starts_at: startsAt,
    ends_at: text(item.endsAt),
    image_url: firstImage(item),
    lat: num(venue.latitude),
    lng: num(venue.longitude),
    city_slug: citySlug(venue.citySlug),
    genres: names(item.genres, MAX_GENRES),
    lineup: names(item.lineup, MAX_LINEUP),
    about: plainText(item.about),
  };
}

export function parseXceedEvents(items: unknown[]): ExternalEventRow[] {
  return items.flatMap((item) => {
    const row = isItem(item) ? toRow(item) : null;
    return row ? [row] : [];
  });
}
