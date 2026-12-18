import { createClient } from 'npm:@supabase/supabase-js@2';
import { callVibeTool } from '../_shared/vibe/mcp.ts';
import type { VibeEvent } from '../_shared/vibe/events.ts';
import { type CachedEvent, handleVibeEvents } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false } });

async function getUserId(request: Request): Promise<string | null> {
  const authorization = request.headers.get('Authorization');
  if (!authorization) return null;
  const client = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false },
  });
  const { data, error } = await client.auth.getUser();
  return error ? null : (data.user?.id ?? null);
}

async function getVenueName(venueId: string): Promise<string | null> {
  const { data } = await admin
    .from('venues')
    .select('name')
    .eq('id', venueId)
    .eq('is_active', true)
    .neq('kind', 'spot')
    .maybeSingle();
  return data?.name ?? null;
}

async function readCache(venueId: string): Promise<CachedEvent | null> {
  const { data } = await admin
    .from('venue_vibe_events')
    .select('event, fetched_at')
    .eq('venue_id', venueId)
    .maybeSingle();
  if (!data) return null;
  return { event: (data.event as VibeEvent | null) ?? null, fetchedAt: new Date(data.fetched_at) };
}

async function writeCache(venueId: string, event: VibeEvent | null): Promise<void> {
  const { error } = await admin
    .from('venue_vibe_events')
    .upsert({ venue_id: venueId, event, fetched_at: new Date().toISOString() });
  if (error) throw new Error('CACHE_WRITE_FAILED');
}

Deno.serve((request) =>
  handleVibeEvents(request, {
    getUserId,
    getVenueName,
    readCache,
    writeCache,
    callTool: (name, args) => callVibeTool(fetch, name, args),
    now: () => new Date(),
  }),
);
