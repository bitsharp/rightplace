import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { StoryRing } from '@/components/app/StoryRing';
import type { AvatarPhoto } from '@/components/ui/Avatar';
import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

export type ProfileStory = { seen: boolean; onOpen: () => void };

type Props = {
  // Only given when the server signed a URL for this viewer: without it there is nothing to enlarge (principle 1).
  photo?: AvatarPhoto;
  size: number;
  onLongPress?: () => void;
  disabled?: boolean;
  // A story of the last 24 h I may see (Miro, Dec 2026, "come IG"): ring around the face, tap opens it.
  story?: ProfileStory | null;
  children: ReactNode;
};

const RING_GAP = 6;

// Wraps the big avatar of a profile header: a tap opens the photo alone in the shared full-screen viewer
// (AvatarViewerHost); with only the initial it is inert. A long press stays free for another action (my photo sheet).
// With a story the tap opens the story and the long press enlarges the photo, as on Instagram.
export function EnlargeablePhoto({ photo, size, onLongPress, disabled, story, children }: Props) {
  const { t } = useTranslation('profile');
  const open = useAvatarViewer((state) => state.open);
  const enlarge = photo ? () => open(photo) : undefined;
  if (story) {
    const ringSize = size + 2 * RING_GAP;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('avatar.openStory')}
        disabled={disabled}
        onPress={story.onOpen}
        onLongPress={enlarge ?? onLongPress}
        style={{ width: ringSize, height: ringSize }}
      >
        <StoryRing size={ringSize} seen={story.seen}>
          {children}
        </StoryRing>
      </Pressable>
    );
  }
  return (
    <Pressable
      accessible={enlarge !== undefined}
      accessibilityRole={enlarge ? 'button' : undefined}
      accessibilityLabel={enlarge ? t('avatar.enlarge') : undefined}
      disabled={disabled}
      onPress={enlarge}
      onLongPress={onLongPress}
      style={{ width: size, height: size }}
    >
      {children}
    </Pressable>
  );
}
