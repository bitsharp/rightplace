import type { AuthErrorCode } from './authErrors';

// SOCIAL_CANCELLED = the person closed the sheet: never shown as an error.
export type SocialErrorCode = AuthErrorCode | 'SOCIAL_CANCELLED';

// The provider sends the user back to rightplace://auth/callback?code=…: the one-time PKCE code.
export function authCodeFromUrl(url: string): string | null {
  const query = url.split('#')[0]?.split('?')[1];
  if (!query) return null;
  const code = new URLSearchParams(query).get('code');
  return code ? code : null;
}
