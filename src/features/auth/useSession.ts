import { TERMS_VERSION } from '@/features/legal/termsVersion';
import { useMyProfile } from '@/features/profile/hooks';

import { deriveSessionStatus } from './domain/sessionStatus';
import { useAuthStore } from './store/authStore';
import { useSignUpConsent } from './useSignUpConsent';

export function useSession() {
  const { initialized, session } = useAuthStore();
  const userId = session?.emailConfirmed ? session.userId : undefined;
  const profileQuery = useMyProfile(userId);
  const profile = profileQuery.isSuccess ? profileQuery.data : undefined;
  const termsPending = profile != null && !profile.termsAccepted;
  const signUpConsent = useSignUpConsent(
    userId,
    termsPending && session?.signUpTermsVersion === TERMS_VERSION,
  );

  return {
    status: deriveSessionStatus({
      initialized,
      session,
      // while the sign-up consent is being recorded the user waits (boot screen), never sees the consent step
      profile: profile && {
        ...profile,
        termsAccepted: profile.termsAccepted || signUpConsent.pending,
      },
    }),
    email: session?.email ?? null,
    userId: session?.userId ?? null,
    profile: profile ?? null,
    profileError: profileQuery.isError,
    retryProfile: profileQuery.refetch,
  };
}
