import { useRouter, type Href } from 'expo-router';
import { useEffect } from 'react';

import type { SessionStatus } from '@/features/auth/domain/sessionStatus';
import { useSession } from '@/features/auth/useSession';
import { useTourStore } from '@/features/tour/store/tourStore';
import { useTourHydrated } from '@/features/tour/useTourHydrated';

const HOME: Record<Exclude<SessionStatus, 'loading'>, Href> = {
  signedOut: '/sign-up',
  unverified: '/verify-email',
  needsConsent: '/consent',
  needsProfile: '/profile-setup',
  needsHandle: '/handle',
  ready: '/map',
};

function homeOf(status: SessionStatus, hydrated: boolean, welcomeSeen: boolean): Href | null {
  if (status === 'loading' || !hydrated) return null;
  // The welcome is the last step of onboarding: once, right before the tabs.
  if (status === 'ready' && !welcomeSeen) return '/welcome';
  return HOME[status];
}

export default function Index() {
  const { status } = useSession();
  const hydrated = useTourHydrated();
  const welcomeSeen = useTourStore((state) => state.welcomeSeen);
  const router = useRouter();
  const home = homeOf(status, hydrated, welcomeSeen);
  // Not <Redirect>: since expo-router 58.1 its focus effect does not run when a Stack.Protected guard
  // sends the app back here (sign-out, session expired), and the app stayed on this empty screen.
  useEffect(() => {
    if (home !== null) router.replace(home);
  }, [home, router]);
  return null;
}
