import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';

import type { MyDeclaration } from '@/features/map/api';
import { MY_DECLARATION_KEY } from '@/features/map/hooks';
import { useCurrentCity } from '@/features/map/useCurrentCity';
import { FALLBACK_TIMEZONE } from '@/features/notifications/api';
import { stopDayAfterReminder } from '@/features/notifications/dayAfter';
import { cityTimezoneKey } from '@/features/notifications/hooks';
import { useSession } from '@/features/auth/useSession';
import { useFollowing } from '@/features/friends/hooks';
import { rpcErrorCodeOf } from '@/lib/rpcError';
import { flipPhoto } from '@/lib/photos/photos';
import { usePhotoFlow } from '@/lib/photos/usePhotoFlow';
import { useVideoPick } from '@/lib/videos/useVideoPick';
import type { PickedVideo } from '@/lib/videos/videos';

import type { PostAudience } from './api';
import { MAX_CAPTION_LENGTH } from './domain/caption';
import { toggleTag } from './domain/tags';
import { useCreatePost, usePostTarget } from './hooks';

// State and actions of the "day after" screen. The photo is the EXIF-free JPEG from preparePhoto.
export function useNewPost() {
  const router = useRouter();
  const { userId, profile } = useSession();
  const target = usePostTarget();
  const create = useCreatePost();
  const queryClient = useQueryClient();
  const citySlug = useCurrentCity();
  const [caption, setCaption] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [video, setVideo] = useState<PickedVideo | null>(null);
  // A post has one picture: a photo replaces the video and the other way round.
  const photoFlow = usePhotoFlow((uri) => {
    setPhotoUri(uri);
    setVideo(null);
  });
  const videoPick = useVideoPick((picked) => {
    setVideo(picked);
    setPhotoUri(null);
  });
  const [isFlipping, setIsFlipping] = useState(false);
  // Miro, Dec 2026: people I follow tagged in the story.
  const [tagged, setTagged] = useState<string[]>([]);
  const [tagSheetOpen, setTagSheetOpen] = useState(false);
  // Miro, Dec 2026: each post is for followers or for everyone; it starts like the profile.
  const [audience, setAudience] = useState<PostAudience>(
    profile?.isPublic ? 'public' : 'followers',
  );
  const following = useFollowing();
  const taggable = (following.data ?? []).map(({ userId: id, handle }) => ({ userId: id, handle }));
  const hasContent = caption.trim() !== '' || photoUri !== null || video !== null;

  // A failed flip keeps the photo as it was: nothing is lost, the button can be tried again.
  const flip = async () => {
    if (!photoUri || isFlipping) return;
    setIsFlipping(true);
    try {
      setPhotoUri(await flipPhoto(photoUri));
    } catch (error) {
      console.warn('Ribalta foto non riuscito', error);
    } finally {
      setIsFlipping(false);
    }
  };

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/feed'));
  const publish = () => {
    if (!userId || !hasContent) return;
    create.mutate(
      {
        userId,
        caption,
        cleanUri: photoUri,
        video,
        roomId: target.data?.roomId ?? null,
        tagged,
        audience,
      },
      {
        onSuccess: () => {
          // cache reads only: no extra query is started (or awaited) by publishing
          const declaration = queryClient.getQueryData<MyDeclaration | null>(MY_DECLARATION_KEY);
          const timezone = queryClient.getQueryData<string>(cityTimezoneKey(citySlug));
          stopDayAfterReminder({
            nightDate: target.data?.nightDate ?? null,
            declarationExpiresAt: declaration?.expiresAt ?? null,
            timezone: timezone ?? FALLBACK_TIMEZONE,
          });
          leave();
        },
      },
    );
  };

  return {
    target: target.data ?? null,
    targetLoaded: target.isSuccess,
    targetFailed: target.isError,
    caption,
    setCaption: (text: string) => setCaption(text.slice(0, MAX_CAPTION_LENGTH)),
    photoUri,
    removePhoto: () => setPhotoUri(null),
    flipPhoto: () => void flip(),
    isFlipping,
    photoFlow,
    video,
    videoNotice: videoPick.notice,
    pickVideo: videoPick.pick,
    removeVideo: () => setVideo(null),
    audience,
    setAudience,
    taggable,
    tagged,
    taggedPeople: taggable.filter((person) => tagged.includes(person.userId)),
    toggleTag: (id: string) => setTagged((current) => toggleTag(current, id)),
    tagSheetOpen,
    openTagSheet: () => setTagSheetOpen(true),
    closeTagSheet: () => setTagSheetOpen(false),
    canPublish: hasContent && !create.isPending && !isFlipping,
    isPublishing: create.isPending,
    errorCode: rpcErrorCodeOf(create.error),
    publish,
    close: leave,
    goToMap: () => router.replace('/map'),
  };
}
