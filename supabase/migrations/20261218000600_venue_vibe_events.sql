-- Miro, Dec 2026: the venue page shows the type of night and, when there is one, its photo, from the Vibe Events
-- connector (https://www.vibeevents.it/mcp). Only the Edge Function venue-vibe-events reads and writes this cache,
-- with the service role: the client never sees it directly and never calls Vibe Events itself.
create table public.venue_vibe_events (
  venue_id uuid primary key references public.venues (id) on delete cascade,
  -- { title, url, category, vibe, imageUrl, date } or null when Vibe Events has nothing for this venue
  event jsonb,
  fetched_at timestamptz not null default now()
);

comment on table public.venue_vibe_events is
  'Cache (6 h) of the Vibe Events night shown on a Google venue page. Never holds user data; spots are never looked up. '
  'Service role only.';

alter table public.venue_vibe_events enable row level security;
revoke all on public.venue_vibe_events from anon, authenticated;
