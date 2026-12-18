import { z } from 'zod';

import type { AgeBand, Gender } from './api';
import type { FollowStatus } from './domain/followButton';

// Who liked a post or a chat message, as the server shows them to me: public identity only (principle 1) and my own
// follow state toward them, so the list can offer "Segui" like Instagram. followState is null when the server
// predates these columns (no follow button then).
export type Liker = {
  userId: string;
  handle: string;
  likedAt: string;
  ageBand: AgeBand | null;
  gender: Gender | null;
  isCreator: boolean;
  followState: FollowStatus | null;
  followsMe: boolean;
  isMe: boolean;
};

const identity = {
  user_id: z.string(),
  handle: z.string(),
  age_band: z.enum(['18-24', '25-34', '35-44', '45+']).nullable().default(null),
  gender: z.enum(['female', 'male', 'other']).nullable().default(null),
  is_creator: z.boolean().default(false),
  follow_state: z.enum(['none', 'pending', 'accepted']).nullable().default(null),
  follows_me: z.boolean().default(false),
  is_me: z.boolean().default(false),
};

export function parseLikers(rows: unknown, dateColumn: 'liked_at' | 'created_at'): Liker[] {
  const schema = z
    .object({ ...identity, liked_at: z.string().optional(), created_at: z.string().optional() })
    .refine((row) => row[dateColumn] !== undefined, { message: `missing ${dateColumn}` });
  return z
    .array(schema)
    .parse(rows)
    .map((row) => ({
      userId: row.user_id,
      handle: row.handle,
      likedAt: row[dateColumn] ?? '',
      ageBand: row.age_band,
      gender: row.gender,
      isCreator: row.is_creator,
      followState: row.follow_state,
      followsMe: row.follows_me,
      isMe: row.is_me,
    }));
}
