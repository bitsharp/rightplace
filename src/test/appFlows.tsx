import { fireEvent, screen } from '@testing-library/react-native';
import { renderRouter } from 'expo-router/testing-library';
import path from 'path';

import { useAuthStore } from '@/features/auth/store/authStore';

import { fakeProfileRow, fakeUserSession, setFakeSession, setFakeTable } from './fakeSupabase';

export const APP_DIR = path.join(__dirname, '..', '..', 'app');

type AppState =
  'signedOut' | 'unverified' | 'needsConsent' | 'needsProfile' | 'needsHandle' | 'ready';

// Puts the fake backend in a given session state, then renders the real router.
export async function renderApp(
  state: AppState,
  initialUrl = '/',
  profile: Record<string, unknown> = {},
  userMetadata: Record<string, unknown> = {},
) {
  useAuthStore.setState({ initialized: false, session: null });
  if (state !== 'signedOut') {
    setFakeSession(
      fakeUserSession({
        user_metadata: userMetadata,
        ...(state === 'unverified' ? { email_confirmed_at: null } : {}),
      }),
    );
  }
  // new social user: no consent and no profile data yet
  if (state === 'needsConsent')
    setFakeTable('profiles', [
      fakeProfileRow({
        birth_date: null,
        gender: null,
        terms_accepted_at: null,
        terms_version: null,
        ...profile,
      }),
    ]);
  if (state === 'needsProfile')
    setFakeTable('profiles', [fakeProfileRow({ birth_date: null, gender: null })]);
  if (state === 'needsHandle')
    setFakeTable('profiles', [fakeProfileRow({ handle_confirmed_at: null, ...profile })]);
  if (state === 'ready') setFakeTable('profiles', [fakeProfileRow(profile)]);
  return renderRouter(APP_DIR, { initialUrl });
}

export async function sendCaptchaToken(token = 'cf-token') {
  await fireEvent(screen.getByTestId('turnstile-webview'), 'message', {
    nativeEvent: { data: JSON.stringify({ type: 'token', token }) },
  });
}
