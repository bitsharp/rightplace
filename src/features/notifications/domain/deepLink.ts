import { isHandleShaped } from '@/features/profile/domain/handle';

const SCHEME = 'rightplace://';
const FALLBACK = '/map';
const ID = /^[A-Za-z0-9-]+$/;

const STATIC_ROUTES: Record<string, string> = {
  'post/new': '/post/new',
  feed: '/feed',
  creator: '/creator',
  // follow requests live on the People screen (opened from the venue grid)
  'friends/requests': '/friends/people',
  chat: '/chat',
  map: '/map',
  // the support inbox: the route itself redirects anyone who is not support
  'support/feedback': '/support/feedback',
};

// A like or reply on a comment opens the post with the comments sheet on that comment.
function postRoute(postId: string, query: string | undefined): string {
  const commentId = new URLSearchParams(query ?? '').get('comment');
  if (!commentId || !ID.test(commentId)) return `/post/${postId}`;
  return `/post/${postId}?comments=1&comment=${commentId}`;
}

// Notification URLs come from the server (or from outside): anything not recognised opens the map.
export function routeForNotification(url: string | null | undefined): string {
  if (!url?.startsWith(SCHEME)) return FALLBACK;
  const [path = '', query] = url.slice(SCHEME.length).split('?');
  const fixed = STATIC_ROUTES[path];
  if (fixed) return fixed;
  const [first, id, last, ...extra] = path.split('/');
  if (extra.length > 0) return FALLBACK;
  if (first === 'night' && last === 'chat' && id && ID.test(id)) return `/night/${id}/chat`;
  if (first === 'post' && id && last === undefined && ID.test(id)) return postRoute(id, query);
  if (first === 'dm' && id && last === undefined && ID.test(id)) return `/dm/${id}`;
  // a friend picked the same night as me (friend_joined)
  if (first === 'venue' && id && last === undefined && ID.test(id)) return `/venue/${id}`;
  if (first === 'u' && id && last === undefined && isHandleShaped(id)) return `/u/${id}`;
  return FALLBACK;
}
