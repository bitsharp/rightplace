import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { PhotoFrame } from './PhotoFrame';
import { PhotoViewer } from './PhotoViewer';

// The real clip is tested in VideoClip.test: here only who plays and who does not.
jest.mock('./VideoClip', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    VideoClip: ({ uri, playing }: { uri: string; playing: boolean }) => (
      <Text testID="video-clip">{`${uri} ${playing ? 'playing' : 'paused'}`}</Text>
    ),
  };
});

const VIDEO = 'https://signed.test/posts/u1/a.mp4?token=1';
const PHOTO = 'https://signed.test/posts/u1/b.jpg?token=1';

describe('PhotoFrame con un video', () => {
  it('di default mostra il video fermo', async () => {
    await render(<PhotoFrame height={200} uri={VIDEO} />);
    expect(screen.getByText(`${VIDEO} paused`)).toBeOnTheScreen();
  });

  it('con playing lo fa partire', async () => {
    await render(<PhotoFrame height={200} uri={VIDEO} playing />);
    expect(screen.getByText(`${VIDEO} playing`)).toBeOnTheScreen();
  });

  it('una foto resta una foto', async () => {
    await render(<PhotoFrame height={200} uri={PHOTO} />);
    expect(screen.queryByTestId('video-clip')).toBeNull();
  });
});

describe('PhotoViewer con foto e video', () => {
  const media = [
    { id: 'a', uri: VIDEO },
    { id: 'b', uri: PHOTO },
    { id: 'c', uri: 'https://signed.test/posts/u1/c.mov?token=1' },
  ];

  it('suona solo il video della pagina aperta', async () => {
    await render(<PhotoViewer photos={media} index={0} onClose={jest.fn()} />);
    expect(screen.getByText(`${VIDEO} playing`)).toBeOnTheScreen();
  });

  it('scorrendo, il video lasciato si ferma', async () => {
    await render(<PhotoViewer photos={media} index={0} onClose={jest.fn()} />);
    const { width } = Dimensions.get('window');
    await fireEvent(screen.getByTestId('photo-viewer-list'), 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: width, y: 0 } },
    });
    expect(screen.getByText(`${VIDEO} paused`)).toBeOnTheScreen();
  });

  it('chiede la pagina successiva vicino alla fine', async () => {
    const onEndReached = jest.fn();
    await render(
      <PhotoViewer photos={media} index={0} onClose={jest.fn()} onEndReached={onEndReached} />,
    );
    expect(screen.getByTestId('photo-viewer-list').props.onEndReached).toBe(onEndReached);
  });
});
