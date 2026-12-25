import { createClient } from 'npm:@supabase/supabase-js@2';
import type { PhotoRow } from '../_shared/apify/venuePhotos.ts';
import { handleVenuePhotos } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
// Same two secrets as external-events-apify, which starts the run that calls this function.
const key = Deno.env.get('EXTERNAL_EVENTS_KEY') ?? '';
const apifyToken = Deno.env.get('APIFY_TOKEN') ?? '';

const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

// Only the two fields we keep leave Apify.
async function fetchItems(datasetId: string): Promise<unknown[]> {
  const url = `https://api.apify.com/v2/datasets/${datasetId}/items?format=json&fields=placeId,imageUrl`;
  const response = await fetch(url, { headers: { Authorization: `Bearer ${apifyToken}` } });
  if (!response.ok) throw new Error(`APIFY_${response.status}`);
  const items: unknown = await response.json();
  return Array.isArray(items) ? items : [];
}

// A run mixes the cities and the import works on one at a time, ignoring the places of the others.
async function importRows(rows: PhotoRow[]): Promise<number> {
  const { data: cities, error } = await admin.from('cities').select('slug').eq('is_active', true);
  if (error) throw new Error('CITIES_FAILED');
  let imported = 0;
  for (const { slug } of cities) {
    const result = await admin.rpc('import_venue_photos_apify', { p_city_slug: slug, p_rows: rows });
    if (result.error) throw new Error('IMPORT_FAILED');
    imported += typeof result.data === 'number' ? result.data : 0;
  }
  return imported;
}

Deno.serve((request) =>
  handleVenuePhotos(request, { key, fetchItems, importRows, log: (m) => console.log(m) }),
);
