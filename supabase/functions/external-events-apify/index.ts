import { createClient } from 'npm:@supabase/supabase-js@2';
import type { ExternalEventRow } from '../_shared/xceed/events.ts';
import { handleExternalEvents } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
// `supabase secrets set EXTERNAL_EVENTS_KEY=... APIFY_TOKEN=...`; the same key goes in the Apify webhook header.
const key = Deno.env.get('EXTERNAL_EVENTS_KEY') ?? '';
const apifyToken = Deno.env.get('APIFY_TOKEN') ?? '';
const ACTOR = Deno.env.get('APIFY_EVENTS_ACTOR') ?? 'hypebridge~xceed-events-scraper';
const MAX_ITEMS = 1000;

const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

async function fetchItems(datasetId: string | null): Promise<unknown[]> {
  const path = datasetId ? `datasets/${datasetId}/items` : `acts/${ACTOR}/runs/last/dataset/items`;
  const url = `https://api.apify.com/v2/${path}?clean=true&format=json&limit=${MAX_ITEMS}${datasetId ? '' : '&status=SUCCEEDED'}`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${apifyToken}` } });
  if (!response.ok) throw new Error(`APIFY_${response.status}`);
  const items: unknown = await response.json();
  return Array.isArray(items) ? items : [];
}

async function importRows(rows: ExternalEventRow[]): Promise<number> {
  const { data, error } = await admin.rpc('import_external_events', {
    p_source: 'xceed',
    p_rows: rows,
  });
  if (error) throw new Error('IMPORT_FAILED');
  return typeof data === 'number' ? data : 0;
}

Deno.serve((request) =>
  handleExternalEvents(request, { key, fetchItems, importRows, log: (m) => console.log(m) }),
);
