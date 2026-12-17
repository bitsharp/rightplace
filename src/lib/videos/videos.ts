import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';

import { RpcError, toRpcErrorCode } from '@/lib/rpcError';
import { supabase } from '@/lib/supabase';

import { stripVideoMetadata } from './stripVideoMetadata';

export const MAX_VIDEO_SECONDS = 60;
// Supabase Free caps one upload at 50 MB (same limit on the buckets, migration 0057).
export const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export type VideoMime = 'video/mp4' | 'video/quicktime';
export type PickedVideo = { uri: string; mimeType: VideoMime };
export type PickVideoResult =
  | { status: 'picked'; video: PickedVideo }
  | { status: 'cancelled' }
  | { status: 'tooLong' }
  | { status: 'tooBig' };

// Gallery only: the system picker needs no permission and the app never records sound (RECORD_AUDIO stays blocked).
// On iOS the trim editor keeps the clip within 60 s and the export re-encodes it to H.264 720p (smaller uploads).
const options = (): ImagePicker.ImagePickerOptions => ({
  mediaTypes: ['videos'],
  allowsEditing: true,
  videoMaxDuration: MAX_VIDEO_SECONDS,
  videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
});

const mimeOf = (value: string | undefined): VideoMime =>
  value === 'video/quicktime' ? 'video/quicktime' : 'video/mp4';

export async function pickVideo(): Promise<PickVideoResult> {
  const result = await ImagePicker.launchImageLibraryAsync(options());
  const [asset] = result.assets ?? [];
  if (result.canceled || !asset) return { status: 'cancelled' };
  if ((asset.duration ?? 0) > MAX_VIDEO_SECONDS * 1000) return { status: 'tooLong' };
  if ((asset.fileSize ?? 0) > MAX_VIDEO_BYTES) return { status: 'tooBig' };
  return { status: 'picked', video: { uri: asset.uri, mimeType: mimeOf(asset.mimeType) } };
}

export type VideoBucket = 'chat-photos' | 'posts';

// The path is <user id>/<uuid>.mp4|mov, the only video shape the RPCs accept. The location metadata is removed from
// the bytes before they leave the phone (principle 3); the original file is never uploaded.
export async function uploadVideo(
  bucket: VideoBucket,
  userId: string,
  video: PickedVideo,
): Promise<string> {
  const original = new Uint8Array(await (await fetch(video.uri)).arrayBuffer());
  const { bytes } = stripVideoMetadata(original);
  if (bytes.length > MAX_VIDEO_BYTES) throw new RpcError('VIDEO_TOO_BIG');
  const extension = video.mimeType === 'video/quicktime' ? 'mov' : 'mp4';
  const path = `${userId}/${Crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, bytes, { contentType: video.mimeType, upsert: false });
  if (error) throw new RpcError(toRpcErrorCode(error));
  return path;
}
