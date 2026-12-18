import { uploadPhoto } from '@/lib/photos/photos';
import { uploadVideo, type PickedVideo } from '@/lib/videos/videos';

import { createPost, type PostAudience } from './api';

export type PublishInput = {
  userId: string;
  caption: string;
  // Output of preparePhoto (EXIF-free JPEG, <= 1280 px), never the original picture.
  cleanUri: string | null;
  // A video from the gallery (Miro, Dec 2026); it replaces the photo, never both.
  video?: PickedVideo | null;
  // Present only while the night chat is alive and I am a member (get_post_target).
  roomId: string | null;
  // People tagged in the post (Miro, Dec 2026).
  tagged?: string[];
  audience?: PostAudience;
};

// Two files from one JPEG: the post lives 7 days and the chat photo 2, so each needs its own object
// in its own bucket. Known limit: if create_post fails after the uploads, the files stay orphaned
// (backlog: orphan cleanup).
export async function publishPost({
  userId,
  caption,
  cleanUri,
  video,
  roomId,
  tagged,
  audience,
}: PublishInput) {
  // A video is not copied into the night chat: one upload of up to 50 MB is enough.
  if (video) {
    const videoPath = await uploadVideo('posts', userId, video);
    return createPost({
      caption,
      photoPath: videoPath,
      chatPhotoPath: undefined,
      tagged,
      audience,
    });
  }
  const photoPath = cleanUri ? await uploadPhoto('posts', userId, cleanUri) : undefined;
  const chatPhotoPath =
    cleanUri && roomId ? await uploadPhoto('chat-photos', userId, cleanUri) : undefined;
  return createPost({ caption, photoPath, chatPhotoPath, tagged, audience });
}
