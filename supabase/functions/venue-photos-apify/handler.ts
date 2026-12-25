import { parsePhotoRows, type PhotoRow } from '../_shared/apify/venuePhotos.ts';
import { datasetIdOf, hasEventsKey } from '../_shared/apify/webhook.ts';
import { json } from '../_shared/auth.ts';

export type VenuePhotosDeps = {
  key: string;
  fetchItems: (datasetId: string) => Promise<unknown[]>;
  // Returns how many venues got a new photo link.
  importRows: (rows: PhotoRow[]) => Promise<number>;
  log: (message: string) => void;
};

// Called by the Apify webhook of a photo run started by external-events-apify: no user JWT, the credential is
// `x-events-key`.
export async function handleVenuePhotos(
  request: Request,
  deps: VenuePhotosDeps,
): Promise<Response> {
  if (!hasEventsKey(request, deps.key)) return json({ error: 'UNAUTHORIZED' }, 401);
  if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  const datasetId = await datasetIdOf(request);
  if (!datasetId) return json({ error: 'INVALID_DATASET' }, 400);
  try {
    const rows = parsePhotoRows(await deps.fetchItems(datasetId));
    const imported = rows.length > 0 ? await deps.importRows(rows) : 0;
    deps.log(`venue-photos received=${rows.length} imported=${imported}`);
    return json({ received: rows.length, imported });
  } catch (error) {
    deps.log(`venue-photos failed: ${error instanceof Error ? error.message : 'unknown'}`);
    return json({ error: 'IMPORT_FAILED' }, 502);
  }
}
