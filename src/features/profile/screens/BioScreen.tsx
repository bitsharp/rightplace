import { useTranslation } from 'react-i18next';

import { useSession } from '@/features/auth/useSession';

import { BioEditor } from '../components/BioEditor';
import { SettingsPage } from '../components/SettingsPage';
import { useProfileSummary } from '../summary/hooks';

export function BioScreen() {
  const { t } = useTranslation('profile');
  const { userId } = useSession();
  const summary = useProfileSummary(userId);
  return (
    <SettingsPage title={t('bio.title')}>
      {/* waits for the saved text: the field must not start empty and then jump */}
      {summary.isSuccess ? (
        <BioEditor key={summary.data?.bio ?? ''} initial={summary.data?.bio ?? null} />
      ) : null}
    </SettingsPage>
  );
}
