import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import type { AvatarPhoto } from '@/components/ui/Avatar';
import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

type Props = {
  // Only given when the server signed a URL for this viewer: without it there is nothing to enlarge (principle 1).
  photo?: AvatarPhoto;
  size: number;
  onLongPress?: () => void;
  disabled?: boolean;
  children: ReactNode;
};

// Wraps the big avatar of a profile header: a tap opens the photo alone in the shared full-screen viewer
// (AvatarViewerHost); with only the initial it is inert. A long press stays free for another action (my photo sheet).
export function EnlargeablePhoto({ photo, size, onLongPress, disabled, children }: Props) {
  const { t } = useTranslation('profile');
  const open = useAvatarViewer((state) => state.open);
  const enlargeable = photo !== undefined;
  return (
    <Pressable
      accessible={enlargeable}
      accessibilityRole={enlargeable ? 'button' : undefined}
      accessibilityLabel={enlargeable ? t('avatar.enlarge') : undefined}
      disabled={disabled}
      onPress={enlargeable ? () => open(photo) : undefined}
      onLongPress={onLongPress}
      style={{ width: size, height: size }}
    >
      {children}
    </Pressable>
  );
}
