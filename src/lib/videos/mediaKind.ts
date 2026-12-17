// The server accepts media files only as <user id>/<uuid>.jpg|mp4|mov (migration 0057) and signs them with the
// path in the URL, so the extension of the path (never of the query string) tells a video from a photo.
const VIDEO_PATH = /\.(mp4|mov)$/i;

export function isVideoUri(uri: string): boolean {
  const path = uri.split(/[?#]/)[0] ?? '';
  return VIDEO_PATH.test(path);
}
