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
import { rpcErrorCodeOf } from '@/lib/rpcError';
import { flipPhoto } from '@/lib/photos/photos';
import { usePhotoFlow } from '@/lib/photos/usePhotoFlow';
import { pickVideo, type PickedVideo } from '@/lib/videos/videos';

import { MAX_CAPTION_LENGTH } from './domain/caption';
import { useCreatePost, usePostTarget } from './hooks';

// State and actions of the "day after" screen. The photo is the EXIF-free JPEG from preparePhoto.
export function useNewPost() {
  const router = useRouter();
  const { userId } = useSession();
  const target = usePostTarget();
  const create = useCreatePost();
  const queryClient = useQueryClient();
  const citySlug = useCurrentCity();
  const [caption, setCaption] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const video = useVideoChoice();
  // A post has one picture: a photo replaces the video and the other way round.
  const photoFlow = usePhotoFlow((uri) => {
    setPhotoUri(uri);
    video.remove();
  });
  const [isFlipping, setIsFlipping] = useState(false);
  const hasContent = caption.trim() !== '' || photoUri !== null || video.picked !== null;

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
        video: video.picked,
        roomId: target.data?.roomId ?? null,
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
    video: video.picked,
    videoNotice: video.notice,
    pickVideo: () =>
      void video.pick().then((picked) => {
        if (picked) setPhotoUri(null);
      }),
    removeVideo: video.remove,
    canPublish: hasContent && !create.isPending && !isFlipping,
    isPublishing: create.isPending,
    errorCode: rpcErrorCodeOf(create.error),
    publish,
    close: leave,
    goToMap: () => router.replace('/map'),
  };
}

type VideoNotice = 'tooLong' | 'tooBig';

// The gallery video of the post, and why the last one was refused (over 60 s or 50 MB).
function useVideoChoice() {
  const [picked, setPicked] = useState<PickedVideo | null>(null);
  const [notice, setNotice] = useState<VideoNotice | null>(null);
  const pick = async (): Promise<boolean> => {
    const result = await pickVideo();
    if (result.status === 'tooLong' || result.status === 'tooBig') setNotice(result.status);
    if (result.status !== 'picked') return false;
    setNotice(null);
    setPicked(result.video);
    return true;
  };
  return { picked, notice, pick, remove: () => setPicked(null) };
}
