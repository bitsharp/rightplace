import { fireEvent, render, screen } from '@testing-library/react-native';
import { Dimensions } from 'react-native';

import { StoryViewerScreen } from './StoryViewerScreen';

jest.mock('@/components/app/VideoClip', () => {
  const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    VideoClip: ({ uri, playing }: { uri: string; playing: boolean }) => (
      <Text>{`${uri} ${playing ? 'playing' : 'paused'}`}</Text>
    ),
  };
});
jest.mock('../components/CommentsSheet', () => ({ CommentsSheet: () => null }));
const post = (id: string) => ({
  id,
  authorId: 'u1',
  authorHandle: 'volpe.viola',
  isMine: false,
  caption: null,
  hasPhoto: true,
  visibleFrom: '2026-12-17T05:00:00Z',
  likeCount: 0,
  likedByMe: false,
  commentCount: 0,
});
jest.mock('../useStoryViewer', () => ({
  useStoryViewer: () => ({
    avatarUrls: {},
    openAuthor: jest.fn(),
    toggleLike: jest.fn(),
    commentsFor: null,
    openComments: jest.fn(),
    posts: [post('v1'), post('v2')],
    photoUrls: { v1: 'https://s.test/u1/v1.mp4?t=1', v2: 'https://s.test/u1/v2.mov?t=1' },
    tags: {},
    openTagged: jest.fn(),
    isLoading: false,
    close: jest.fn(),
  }),
}));

describe('StoryViewerScreen con i video (Miro, dic 2026)', () => {
  it('parte solo il video della storia aperta', async () => {
    await render(<StoryViewerScreen userId="u1" />);
    expect(screen.getByText('https://s.test/u1/v1.mp4?t=1 playing')).toBeOnTheScreen();
    expect(screen.getByText('https://s.test/u1/v2.mov?t=1 paused')).toBeOnTheScreen();
  });

  it('scorrendo alla storia dopo parte quel video e si ferma il primo', async () => {
    await render(<StoryViewerScreen userId="u1" />);
    const { width } = Dimensions.get('window');
    const list = screen.getByTestId('story-pages');
    await fireEvent(list, 'momentumScrollEnd', {
      nativeEvent: { contentOffset: { x: width, y: 0 } },
    });
    expect(screen.getByText('https://s.test/u1/v1.mp4?t=1 paused')).toBeOnTheScreen();
    expect(screen.getByText('https://s.test/u1/v2.mov?t=1 playing')).toBeOnTheScreen();
  });
});
