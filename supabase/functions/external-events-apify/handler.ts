import { json, safeEqual } from '../_shared/auth.ts';
import { type ExternalEventRow, parseXceedEvents } from '../_shared/xceed/events.ts';
import type { LocateResult } from '../_shared/xceed/locate.ts';

export type ExternalEventsDeps = {
  key: string;
  // null: the dataset of the actor's last succeeded run.
  fetchItems: (datasetId: string | null) => Promise<unknown[]>;
  importRows: (rows: ExternalEventRow[]) => Promise<number>;
  log: (message: string) => void;
  // Looks up on Google the venues not in our catalogue (absent: skipped).
  locate?: () => Promise<LocateResult>;
};

const DATASET_ID = /^[A-Za-z0-9]{1,64}$/;

// Fail closed: an unset EXTERNAL_EVENTS_KEY or a missing header never authorizes.
function isAuthorized(request: Request, key: string): boolean {
  const provided = request.headers.get('x-events-key');
  if (key === '' || provided === null || provided === '') return false;
  return safeEqual(provided, key);
}

async function datasetIdOf(request: Request): Promise<string | null | undefined> {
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

// Called by an Apify webhook (run succeeded) or by hand: there is no user JWT, the credential is `x-events-key`.
export async function handleExternalEvents(
  request: Request,
  deps: ExternalEventsDeps,
): Promise<Response> {
  if (!isAuthorized(request, deps.key)) return json({ error: 'UNAUTHORIZED' }, 401);
  if (request.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  const datasetId = await datasetIdOf(request);
  if (datasetId === undefined) return json({ error: 'INVALID_DATASET' }, 400);
  try {
    const rows = parseXceedEvents(await deps.fetchItems(datasetId));
    const imported = rows.length > 0 ? await deps.importRows(rows) : 0;
    deps.log(`external-events received=${rows.length} imported=${imported}`);
    const venues = await locate(deps);
    return json(venues ? { received: rows.length, imported, venues } : { received: rows.length, imported });
  } catch {
    deps.log('external-events failed');
    return json({ error: 'IMPORT_FAILED' }, 502);
  }
}

// The nights are already saved: a failed lookup only leaves some venues off the map until the next import.
async function locate(deps: ExternalEventsDeps): Promise<LocateResult | null> {
  if (!deps.locate) return null;
  try {
    const venues = await deps.locate();
    deps.log(`external-events venues looked_up=${venues.looked_up} found=${venues.found} linked=${venues.linked}`);
    return venues;
  } catch {
    deps.log('external-events venues failed');
    return null;
  }
}
