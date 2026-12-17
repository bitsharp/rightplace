import { isVideoUri } from './mediaKind';

describe('isVideoUri', () => {
  it.each([
    'https://x.supabase.co/storage/v1/object/sign/posts/u1/aaaa.mp4?token=abc.jpg',
    'https://x.supabase.co/storage/v1/object/sign/chat-photos/u1/aaaa.MOV?token=1',
    'file:///var/mobile/clip.mov',
  ])('video: %s', (uri) => {
    expect(isVideoUri(uri)).toBe(true);
  });

  it.each([
    'https://x.supabase.co/storage/v1/object/sign/posts/u1/aaaa.jpg?token=x.mp4',
    'file:///clean.jpg',
    '',
  ])('non video: %s', (uri) => {
    expect(isVideoUri(uri)).toBe(false);
  });
});
