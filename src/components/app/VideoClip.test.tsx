import { render, screen } from '@testing-library/react-native';

import { hasNativeModule } from '@/features/auth/nativeSupport';

import { VideoClip } from './VideoClip';

const mockPlayer = { play: jest.fn(), pause: jest.fn(), loop: false, muted: false };
jest.mock('expo-video', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    useVideoPlayer: jest.fn((_source: unknown, setup?: (player: unknown) => void) => {
      setup?.(mockPlayer);
      return mockPlayer;
    }),
    VideoView: (props: Record<string, unknown>) => <View testID="video-view" {...props} />,
  };
});
jest.mock('@/features/auth/nativeSupport', () => ({ hasNativeModule: jest.fn(() => true) }));

const uri = 'https://signed.test/posts/u1/a.mp4?token=1';

describe('VideoClip', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(hasNativeModule).mockReturnValue(true);
  });

  it('in riproduzione: parte, in loop', async () => {
    await render(<VideoClip uri={uri} height={200} playing muted={false} label="video" />);
    expect(screen.getByTestId('video-view')).toBeOnTheScreen();
    expect(mockPlayer.loop).toBe(true);
    expect(mockPlayer.muted).toBe(false);
    expect(mockPlayer.play).toHaveBeenCalled();
  });

  it('in anteprima: fermo, muto, con il simbolo play', async () => {
    await render(<VideoClip uri={uri} height={200} playing={false} muted label="video" />);
    expect(mockPlayer.pause).toHaveBeenCalled();
    expect(mockPlayer.play).not.toHaveBeenCalled();
    expect(mockPlayer.muted).toBe(true);
    expect(screen.getByTestId('video-play-badge', { includeHiddenElements: true })).toBeTruthy();
  });

  it('su una build senza il modulo video mostra l’invito ad aggiornare, senza caricare il player', async () => {
    jest.mocked(hasNativeModule).mockReturnValue(false);
    await render(<VideoClip uri={uri} height={200} playing label="video" />);
    expect(screen.queryByTestId('video-view')).toBeNull();
    expect(screen.getByText('ui:video.updateApp')).toBeOnTheScreen();
  });
});
