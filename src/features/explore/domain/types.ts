import type { VenueKind } from '@/features/venues/domain/venueList';

// One square of the venue grid (former Friends tab): every venue of the city, with the posts I may see there.
export type VenueTile = {
  venueId: string;
  name: string;
  kind: VenueKind;
  postCount: number;
  newCount: number;
  lastPostAt: string | null;
  // The newest photo post I may see there (signed separately), else the venue's own cover photo, else nothing.
  coverPostId: string | null;
  coverPhotoUrl: string | null;
};

// A night of a main venue scraped from Xceed through Apify (third party, not an advert).
export type ExternalEvent = {
  eventId: string;
  title: string;
  venueName: string | null;
  venueId: string | null;
  startsAt: string;
  endsAt: string | null;
  imageUrl: string | null;
  url: string;
};

// The strip above the grid: creator events that pay to be shown first (SPONSORIZZATA), then the Xceed ones.
export type ExploreEvent =
  | {
      kind: 'sponsored';
      id: string;
      title: string;
      venueId: string;
      venueName: string;
      startsAt: string;
    }
  | { kind: 'external'; id: string; event: ExternalEvent };
