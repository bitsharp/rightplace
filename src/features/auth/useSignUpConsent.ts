import { useQuery, useQueryClient } from '@tanstack/react-query';

import { acceptTerms } from '@/features/legal/api';
import { myProfileKey } from '@/features/profile/hooks';

// Email sign-up already asked for the consent (checkbox): once the session exists it is recorded once, so the user
// does not see the consent step twice. A query (not an effect) so every useSession instance shares one call.
// If it fails the guard asks at the consent step: nobody enters without a recorded consent.
export function useSignUpConsent(
  userId: string | undefined,
  enabled: boolean,
): { pending: boolean } {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ['terms', 'signUpConsent', userId],
    enabled: enabled && Boolean(userId),
    retry: false,
    retryOnMount: false,
    staleTime: Infinity,
    meta: { persist: false },
    queryFn: async () => {
      try {
        await acceptTerms();
      } catch (error) {
        console.warn('sign-up consent not recorded', error);
        throw error;
      }
      await queryClient.invalidateQueries({ queryKey: myProfileKey(userId) });
      return true;
    },
  });
  return { pending: enabled && query.isPending };
}
