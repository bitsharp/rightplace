import { safeEqual } from '../auth.ts';

const DATASET_ID = /^[A-Za-z0-9]{1,64}$/;

// Fail closed: an unset key or a missing header never authorizes.
export function hasEventsKey(request: Request, key: string): boolean {
  const provided = request.headers.get('x-events-key');
  if (key === '' || provided === null || provided === '') return false;
  return safeEqual(provided, key);
}

// `resource.defaultDatasetId` of an Apify webhook: null when absent, undefined when it is not a plain id.
export async function datasetIdOf(request: Request): Promise<string | null | undefined> {
  const body: unknown = await request.json().catch(() => ({}));
  const resource =
    typeof body === 'object' && body !== null
      ? (body as { resource?: unknown }).resource
      : undefined;
  const id =
    typeof resource === 'object' && resource !== null
      ? (resource as { defaultDatasetId?: unknown }).defaultDatasetId
      : undefined;
  if (id === undefined || id === null) return null;
  return typeof id === 'string' && DATASET_ID.test(id) ? id : undefined;
}
