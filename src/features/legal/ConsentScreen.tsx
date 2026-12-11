import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { signOut } from '@/features/auth/api';
import { AuthLink } from '@/features/auth/components/AuthFields';
import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { useSession } from '@/features/auth/useSession';
import { myProfileKey } from '@/features/profile/hooks';
import { RpcError, type RpcErrorCode } from '@/lib/rpcError';

import { acceptTerms } from './api';

// Explicit consent to terms and privacy, equal for every sign-in method (email, Google, Apple): first step of the
// onboarding, and again whenever TERMS_VERSION changes. The server records date and version (accept_terms).
export function ConsentScreen() {
  const { t } = useTranslation('legal');
  const { userId } = useSession();
  const queryClient = useQueryClient();
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<RpcErrorCode | null>(null);

  const accept = async () => {
    setSaving(true);
    setError(null);
    try {
      await acceptTerms();
      // the session status moves on to the rest of the onboarding once the profile says it is accepted
      await queryClient.invalidateQueries({ queryKey: myProfileKey(userId ?? undefined) });
    } catch (thrown) {
      setError(thrown instanceof RpcError ? thrown.code : 'UNKNOWN');
      setSaving(false);
    }
  };

  return (
    <Screen scroll>
      <AuthHeader step={t('consent.step')} title={t('consent.title')} body={t('consent.body')} />
      <Checkbox label={t('consent.checkbox')} checked={checked} onChange={setChecked} />
      <AuthLink href="/legal/terms" label={t('consent.readTerms')} />
      <AuthLink href="/legal/privacy" label={t('consent.readPrivacy')} />
      {error ? <Text color="error">{t(`errors:rpc.${error}`)}</Text> : null}
      <Button
        label={t('consent.cta')}
        onPress={accept}
        disabled={!checked}
        loading={saving}
        feedback="confirm"
      />
      <Button
        label={t('consent.signOut')}
        variant="ghost"
        size="md"
        onPress={() => void signOut()}
      />
    </Screen>
  );
}
