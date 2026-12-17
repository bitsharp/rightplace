import { Avatar, type AvatarIntent, type AvatarPhoto } from '@/components/ui/Avatar';
import { enlargeBy } from '@/components/ui/enlargeBy';

import { StoryRing } from './StoryRing';

const SIZE = 64;
export const STORY_RING_SIZE = SIZE;
const RING = 3;

type Props = {
  initial: string;
  tone: AvatarIntent;
  seen: boolean;
  photo?: AvatarPhoto;
  // The tap of the ring (opens the story): a long press on the face enlarges the photo instead.
  onPress?: () => void;
};

export function StoryAvatar({ initial, tone, seen, photo, onPress }: Props) {
  return (
    <StoryRing size={SIZE} seen={seen} stroke={RING}>
      <Avatar
        intent={tone}
        initial={initial}
        size={SIZE - RING * 4}
        photo={photo}
        {...enlargeBy(onPress)}
      />
    </StoryRing>
  );
}
