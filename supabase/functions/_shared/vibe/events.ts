// Turns what the Vibe Events connector returns into the little the venue page shows: the type of night (category /
// vibe), a title, a photo only when the event has one, and the event page, which their terms ask us to cite.
export type VibeEvent = {
  title: string;
  url: string;
  category: string | null;
  vibe: string | null;
  imageUrl: string | null;
  date: string | null;
};

export type SearchHit = { id: string; title: string; url: string | null };

type Loose = Record<string, unknown>;

const asRecord = (value: unknown): Loose | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : null;

const firstString = (record: Loose | null, keys: string[]): string | null => {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim() !== '') return value.trim();
    if (Array.isArray(value) && typeof value[0] === 'string') return value.join(', ');
    const nested = asRecord(value);
    if (nested && typeof nested.name === 'string') return nested.name;
    if (nested && typeof nested.url === 'string' && key.includes('image')) return nested.url;
  }
  return null;
};

const isHttps = (value: string | null): value is string =>
  value !== null && /^https:\/\/\S+$/.test(value);

// search → { results: [{ id, title, url }] } (the standard connector shape); a bare array is accepted too.
export function parseSearchHits(payload: unknown): SearchHit[] {
  const list = Array.isArray(payload) ? payload : asRecord(payload)?.results;
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    const record = asRecord(item);
    const id = firstString(record, ['id']);
    if (!record || !id) return [];
    return [
      {
        id,
        title: firstString(record, ['title', 'name']) ?? '',
        url: firstString(record, ['url']),
      },
    ];
  });
}

const labelled = (text: string, labels: string[]): string | null => {
  for (const label of labels) {
    const match = new RegExp(`^\\s*${label}\\s*:\\s*(.+)$`, 'im').exec(text);
    if (match?.[1]) return match[1].trim();
  }
  return null;
};

const imageInText = (text: string): string | null =>
  /https:\/\/\S+\.(?:jpe?g|png|webp)(?:\?\S*)?/i.exec(text)?.[0] ?? null;

// fetch → { id, title, text, url, metadata } (standard connector shape); fields are read defensively.
export function parseEvent(
  payload: unknown,
  hit: SearchHit,
): (VibeEvent & { text: string }) | null {
  const record = asRecord(payload);
  const metadata = asRecord(record?.metadata);
  const text =
    typeof payload === 'string' ? payload : (firstString(record, ['text', 'description']) ?? '');
  const url = firstString(record, ['url']) ?? hit.url;
  if (!isHttps(url)) return null;
  const image =
    firstString(metadata, ['image', 'image_url', 'imageUrl', 'photo', 'cover']) ??
    firstString(record, ['image', 'image_url', 'imageUrl']) ??
    imageInText(text);
  return {
    title: firstString(record, ['title', 'name']) ?? hit.title,
    url,
    category:
      firstString(metadata, ['category', 'categoria']) ?? labelled(text, ['categoria', 'category']),
    vibe: firstString(metadata, ['vibe', 'vibes']) ?? labelled(text, ['vibe']),
    imageUrl: isHttps(image) ? image : null,
    date:
      firstString(metadata, ['date', 'start', 'starts_at', 'data']) ??
      labelled(text, ['data', 'date', 'quando']),
    text,
  };
}

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

// Only an event that names the venue: a search on "Arena" must not show another place's night.
export function belongsToVenue(event: { title: string; text: string }, venueName: string): boolean {
  const name = normalize(venueName);
  if (name.length < 3) return false;
  return normalize(`${event.title} ${event.text}`).includes(name);
}
