import { useTranslation } from 'react-i18next';

import { Button } from '@/components/ui/Button';

export type ChatStatus = 'ready' | 'loading' | 'none';

type Props = { status: ChatStatus; onPress: () => void };

// The night chat is one tap from the venue once I declared there. The room is created by the server with the
// declaration: until its id arrives the button waits (spinner); with no room at all there is nothing to show.
export function GoToChatButton({ status, onPress }: Props) {
  const { t } = useTranslation('chat');
  if (status === 'none') return null;
  return (
    <Button
      label={t('goToChat')}
      onPress={onPress}
      loading={status === 'loading'}
      feedback="confirm"
    />
  );
}
