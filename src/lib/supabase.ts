import 'react-native-url-polyfill/auto';

import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState } from 'react-native';

import { createChunkedStorage } from './chunkedSecureStore';
import type { Database } from './database.types';
import { loadEnv } from './env';

const env = loadEnv();

const storage = createChunkedStorage(SecureStore);
// Same key Supabase uses by default (existing sessions stay valid), written out so sign-out can clear it.
const storageKey = `sb-${new URL(env.supabaseUrl).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseAnonKey, {
  auth: {
    // the session (refresh token) lives in the Keychain/Keystore, never in plain AsyncStorage
    storage,
    storageKey,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // email links come back as deep links with a one-time code (exchangeCodeForSession)
    flowType: 'pkce',
  },
});

// Refresh tokens only while the app is in the foreground (Supabase guidance for React Native).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

// Last resort of sign-out, when Supabase could not close a session it cannot read: forget it on this phone.
export async function clearStoredSession(): Promise<void> {
  for (const key of [storageKey, `${storageKey}-user`, `${storageKey}-code-verifier`]) {
    await storage.removeItem(key).catch((error: unknown) => {
      console.warn(
        `clear stored session failed (${error instanceof Error ? error.name : 'unknown'})`,
      );
    });
  }
}

export type SupabaseClient = typeof supabase;
