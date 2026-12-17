import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';

import { fakeStorageUpload, fakeSupabase } from '@/test/fakeSupabase';

import { MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, pickVideo, uploadVideo } from './videos';

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(),
  VideoExportPreset: { H264_1280x720: 5 },
}));
jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));

const picker = jest.mocked(ImagePicker);
const asset = (overrides: Record<string, unknown> = {}) => ({
  uri: 'file:///clip.mov',
  width: 1280,
  height: 720,
  duration: 12_000,
  fileSize: 4_000_000,
  mimeType: 'video/quicktime',
  type: 'video',
  ...overrides,
});
const pickWith = (value: Record<string, unknown>) =>
  picker.launchImageLibraryAsync.mockResolvedValue({
    canceled: false,
    assets: [asset(value)],
  } as never);

describe('pickVideo', () => {
  it('apre solo la galleria, solo video, con il taglio a 60 secondi e la ricompressione H.264', async () => {
    pickWith({});
    await expect(pickVideo()).resolves.toEqual({
      status: 'picked',
      video: { uri: 'file:///clip.mov', mimeType: 'video/quicktime' },
    });
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        mediaTypes: ['videos'],
        videoMaxDuration: MAX_VIDEO_SECONDS,
        allowsEditing: true,
        videoExportPreset: 5,
      }),
    );
  });

  it('annullato: cancelled', async () => {
    picker.launchImageLibraryAsync.mockResolvedValue({ canceled: true, assets: null } as never);
    await expect(pickVideo()).resolves.toEqual({ status: 'cancelled' });
  });

  it('oltre 60 secondi: tooLong', async () => {
    pickWith({ duration: 61_000 });
    await expect(pickVideo()).resolves.toEqual({ status: 'tooLong' });
  });

  it('oltre 50 MB: tooBig', async () => {
    pickWith({ fileSize: MAX_VIDEO_BYTES + 1 });
    await expect(pickVideo()).resolves.toEqual({ status: 'tooBig' });
  });

  it('un tipo sconosciuto diventa mp4', async () => {
    pickWith({ mimeType: undefined, uri: 'file:///clip.mp4' });
    await expect(pickVideo()).resolves.toMatchObject({ video: { mimeType: 'video/mp4' } });
  });
});

// Minimal MOV: moov/udta holds a GPS string that must not reach the server.
function movWithGps(): ArrayBuffer {
  const gps = [...'+45.4642+009.1900/'].map((char) => char.charCodeAt(0));
  const udta = [0, 0, 0, 8 + gps.length, ...[...'udta'].map((c) => c.charCodeAt(0)), ...gps];
  const moov = [0, 0, 0, 8 + udta.length, ...[...'moov'].map((c) => c.charCodeAt(0)), ...udta];
  return new Uint8Array(moov).buffer;
}

describe('uploadVideo', () => {
  beforeEach(() => {
    jest.mocked(Crypto.randomUUID).mockReturnValue('11111111-2222-4333-8444-555555555555');
    fakeStorageUpload.mockClear();
    global.fetch = jest.fn(async () => ({
      arrayBuffer: async () => movWithGps(),
    })) as unknown as typeof fetch;
  });

  it('carica <userId>/<uuid>.mov senza la posizione, senza sovrascrivere', async () => {
    const path = await uploadVideo('chat-photos', 'user-1', {
      uri: 'file:///clip.mov',
      mimeType: 'video/quicktime',
    });
    expect(path).toBe('user-1/11111111-2222-4333-8444-555555555555.mov');
    expect(fakeSupabase.storage.from).toHaveBeenCalledWith('chat-photos');
    const [, body, options] = fakeStorageUpload.mock.calls[0] ?? [];
    expect(options).toEqual({ contentType: 'video/quicktime', upsert: false });
    expect(String.fromCharCode(...new Uint8Array(body as ArrayBuffer))).not.toContain('45.4642');
  });

  it('mp4 per i video mp4', async () => {
    const path = await uploadVideo('posts', 'user-1', {
      uri: 'file:///clip.mp4',
      mimeType: 'video/mp4',
    });
    expect(path).toBe('user-1/11111111-2222-4333-8444-555555555555.mp4');
  });

  it('un file illeggibile non viene caricato', async () => {
    global.fetch = jest.fn(async () => ({
      arrayBuffer: async () => new Uint8Array([0, 0, 0, 99, 1]).buffer,
    })) as unknown as typeof fetch;
    await expect(
      uploadVideo('posts', 'user-1', { uri: 'file:///x.mp4', mimeType: 'video/mp4' }),
    ).rejects.toThrow('INVALID_VIDEO');
    expect(fakeStorageUpload).not.toHaveBeenCalled();
  });
});
