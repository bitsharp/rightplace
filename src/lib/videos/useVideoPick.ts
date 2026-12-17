import { useState } from 'react';

import { pickVideo, type PickedVideo } from './videos';

export type VideoNotice = 'tooLong' | 'tooBig';

// Opens the gallery for one video; `onPicked` gets it, `notice` says why the last one was refused (> 60 s or 50 MB).
export function useVideoPick(onPicked: (video: PickedVideo) => void) {
  const [notice, setNotice] = useState<VideoNotice | null>(null);
  const pick = async () => {
    const result = await pickVideo();
    if (result.status === 'tooLong' || result.status === 'tooBig') setNotice(result.status);
    if (result.status !== 'picked') return;
    setNotice(null);
    onPicked(result.video);
  };
  return { notice, pick: () => void pick() };
}
