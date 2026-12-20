import { createClient } from 'npm:@supabase/supabase-js@2';
import type { ExternalEventRow } from '../_shared/xceed/events.ts';
import {
  buildPlaceLookup,
  type FoundPlace,
  locateVenues,
  type VenueToLocate,
} from '../_shared/xceed/locate.ts';
import { handleExternalEvents } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
// `supabase secrets set EXTERNAL_EVENTS_KEY=... APIFY_TOKEN=...`; the same key goes in the Apify webhook header.
const key = Deno.env.get('EXTERNAL_EVENTS_KEY') ?? '';
const apifyToken = Deno.env.get('APIFY_TOKEN') ?? '';
const ACTOR = Deno.env.get('APIFY_EVENTS_ACTOR') ?? 'hypebridge~xceed-events-scraper';
const MAX_ITEMS = 1000;
// Google Places key (same secret as places-sync); without it the venues are simply not looked up.
const placesKey = Deno.env.get('GOOGLE_PLACES_API_KEY') ?? '';
// At most this many Text Search calls per import (cost cap): the rest wait for the next day.
const MAX_LOOKUPS = 25;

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

async function toLocate(): Promise<VenueToLocate[]> {
  const { data, error } = await admin.rpc('external_venues_to_locate', { p_limit: MAX_LOOKUPS });
  if (error) throw new Error('TO_LOCATE_FAILED');
  return Array.isArray(data) ? (data as VenueToLocate[]) : [];
}

async function lookup(venue: VenueToLocate): Promise<unknown> {
  const { url, init } = buildPlaceLookup(venue, placesKey);
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(`PLACES_HTTP_${response.status}`);
  return response.json();
}

async function save(citySlug: string, place: FoundPlace): Promise<string> {
  const { data, error } = await admin.rpc('upsert_search_place', { p_city_slug: citySlug, p_row: place });
  if (error || typeof data !== 'string') throw new Error('SAVE_FAILED');
  return data;
}

async function link(citySlug: string, venueName: string, venueId: string | null): Promise<number> {
  const { data, error } = await admin.rpc('link_external_venue', {
    p_city_slug: citySlug,
    p_venue_name: venueName,
    p_venue_id: venueId,
  });
  if (error) throw new Error('LINK_FAILED');
  return typeof data === 'number' ? data : 0;
}

Deno.serve((request) =>
  handleExternalEvents(request, {
    key,
    fetchItems,
    importRows,
    log: (m) => console.log(m),
    locate: placesKey === '' ? undefined : () => locateVenues({ toLocate, lookup, save, link }),
  }),
);
