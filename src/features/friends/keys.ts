import type { QueryClient } from '@tanstack/react-query';

export const USER_SEARCH_KEY = ['userSearch'] as const;
export const userSearchKey = (query: string) => [...USER_SEARCH_KEY, query] as const;
export const FOLLOWING_KEY = ['friends', 'following'] as const;
export const FOLLOWERS_KEY = ['followers'] as const;
export const FOLLOW_REQUESTS_ROOT_KEY = ['followRequests'] as const;
export const FOLLOW_REQUESTS_KEY = [...FOLLOW_REQUESTS_ROOT_KEY, 'list'] as const;
export const FOLLOW_REQUESTS_COUNT_KEY = [...FOLLOW_REQUESTS_ROOT_KEY, 'count'] as const;
export const BLOCKED_KEY = ['blocked'] as const;
export const PHONE_HASH_STATUS_KEY = ['phoneHashStatus'] as const;
export const USER_CONNECTIONS_KEY = ['userConnections'] as const;
export const userConnectionsKey = (userId: string, list: string) =>
  [...USER_CONNECTIONS_KEY, userId, list] as const;

// Everything that is visible only through an accepted follow: when the set of followed people
// changes, the map of friends, the feed, the stories bar and the venue friends must be reloaded.
const FOLLOW_DEPENDENT_KEYS = [
  ['cityMap'],
  ['feed'],
  ['stories'],
  ['storyPosts'],
  ['postComments'],
  ['venueStats'],
  // profile screens: the grid, the counters and the photo of a person depend on the accepted follow too
  ['userPosts'],
  ['profileSummary'],
  ['avatarUrls'],
  // a friend's followers / following lists (and my follow state in them)
  ['userConnections'],
  // who liked a post or a chat message carries my follow state toward each person (the "Segui" button)
  ['postLikers'],
  ['chatMessageLikers'],
] as const;

export function invalidateFollowDependents(queryClient: QueryClient): Promise<unknown> {
  return Promise.all(
    FOLLOW_DEPENDENT_KEYS.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function invalidateKeys(
  queryClient: QueryClient,
  keys: readonly (readonly unknown[])[],
): Promise<unknown> {
  return Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
