import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import type { AuthErrorCode } from './domain/authErrors';
import { hasNativeModule } from './nativeSupport';
import { signInWithApple, signInWithGoogle, type SocialOutcome } from './social';

type Provider = 'google' | 'apple';

// Apple: iOS only, and only where the system says the sheet can be shown.
async function appleIsUsable(): Promise<boolean> {
  if (Platform.OS !== 'ios' || !hasNativeModule('ExpoAppleAuthentication')) return false;
  return AppleAuthentication.isAvailableAsync();
}

const RUN: Record<Provider, () => Promise<SocialOutcome>> = {
  google: signInWithGoogle,
  apple: signInWithApple,
};

export function useSocialSignIn() {
  const showGoogle = hasNativeModule('ExpoWebBrowser');
  const [showApple, setShowApple] = useState(false);
  const [running, setRunning] = useState<Provider | null>(null);
  const [error, setError] = useState<AuthErrorCode | null>(null);

  useEffect(() => {
    let active = true;
    appleIsUsable().then((usable) => active && setShowApple(usable));
    return () => {
      active = false;
    };
  }, []);

  const start = async (provider: Provider) => {
    setError(null);
    setRunning(provider);
    const result = await RUN[provider]();
    setRunning(null);
    // Cancelled = the person changed their mind: no message. Success: the auth listener moves the app on.
    if (!result.ok && result.error !== 'SOCIAL_CANCELLED') setError(result.error);
  };

  return {
    showGoogle,
    showApple,
    running,
    error,
    google: () => start('google'),
    apple: () => start('apple'),
  };
}
