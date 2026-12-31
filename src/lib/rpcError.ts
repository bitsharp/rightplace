import { isNetworkError } from '@/features/auth/domain/authErrors';

// Codes raised by the SQL RPCs (see supabase/README.md).
const SERVER_ERROR_CODES = [
  'NOT_AUTHENTICATED',
  'UNDERAGE',
  'INVALID_ARGUMENT',
  'INVALID_INTENT',
  'CITY_NOT_ACTIVE',
  'VENUE_NOT_ACTIVE',
  'EVENT_NOT_ACTIVE',
  'LOCATION_OPT_OUT',
  'CONTACTS_OPT_OUT',
  'INVALID_HASH',
  'CANNOT_FOLLOW_SELF',
  'BLOCKED',
  'NOT_CREATOR',
  'NOT_FOUND',
  'INVALID_HANDLE',
  'HANDLE_NOT_ALLOWED',
  'HANDLE_TAKEN',
  'HANDLE_CHANGE_TOO_SOON',
  'NOT_ROOM_MEMBER',
  'INVALID_MESSAGE',
  'INVALID_PHOTO_PATH',
  'NO_RECENT_DECLARATION',
  'INVALID_POST',
  'INVALID_COMMENT',
  'POST_NOT_FOUND',
  'COMMENT_NOT_FOUND',
  'INVALID_PARENT',
  'MESSAGE_NOT_FOUND',
  'INVALID_NAME',
  'INVALID_DESCRIPTION',
  'INVALID_TARGET',
  'INVALID_SCHEDULE',
  'TOO_MANY_ACTIVE_EVENTS',
  'EVENT_STARTED',
  'INVALID_SPOT_NAME',
  'INVALID_SPOT_HOURS',
  'SPOT_LIMIT',
  'OUT_OF_CITY',
  'PLACE_NOT_CACHED',
  'INVALID_RATING',
  'INVALID_FEEDBACK_COMMENT',
  'INVALID_SCREEN',
  'INVALID_SCREENSHOT',
  'INVALID_PLATFORM',
  'FEEDBACK_LIMIT',
  'INVALID_AVATAR_PATH',
  'NOT_LINKED',
  'RATE_LIMITED',
  'INVALID_TEXT',
  'SELF',
  'INVALID_BIO',
  'INVALID_REPLY',
  'INVALID_TERMS_VERSION',
  'INVALID_TAGS',
  'CITY_SPOT_NOT_ALLOWED',
] as const;

// Raised on the phone before anything reaches the server (e.g. a video that cannot be cleaned or is too big).
const CLIENT_ERROR_CODES = ['INVALID_VIDEO', 'VIDEO_TOO_BIG'] as const;

export const RPC_ERROR_CODES = [
  ...SERVER_ERROR_CODES,
  ...CLIENT_ERROR_CODES,
  'NETWORK',
  'UNKNOWN',
] as const;
export type RpcErrorCode = (typeof RPC_ERROR_CODES)[number];

export function toRpcErrorCode(error: unknown): RpcErrorCode {
  if (isNetworkError(error)) return 'NETWORK';
  const message =
    typeof error === 'object' && error !== null
      ? (error as { message?: unknown }).message
      : undefined;
  return SERVER_ERROR_CODES.find((code) => code === message) ?? 'UNKNOWN';
}

export class RpcError extends Error {
  constructor(readonly code: RpcErrorCode) {
    super(code);
    this.name = 'RpcError';
  }
}

// For screens that show `errors:rpc.<code>` under a form: null while there is no error.
export function rpcErrorCodeOf(error: unknown): RpcErrorCode | null {
  if (error == null) return null;
  return error instanceof RpcError ? error.code : 'UNKNOWN';
}
