import { fireEvent, render, screen } from '@testing-library/react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { FollowersSection } from './FollowersSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../avatar/hooks', () => ({
  useAvatarUrls: () => ({ u1: 'https://signed.test/a/u1' }),
}));
jest.mock('@/features/friends/hooks', () => ({
  useFollowers: () => ({
    data: [
      { userId: 'u1', handle: 'volpe.viola', ageBand: '18-24', gender: 'male', isCreator: false },
      { userId: 'u2', handle: 'orso.verde', ageBand: '25-34', gender: 'male', isCreator: false },
    ],
  }),
  useRemoveFollower: () => ({ mutate: jest.fn() }),
  useRequestFollow: () => ({ mutate: jest.fn() }),
}));

beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

describe('FollowersSection: le foto dei follower', () => {
  it('il tocco sul volto apre il profilo, la pressione lunga ingrandisce; senza foto c’è l’iniziale', async () => {
    await render(<FollowersSection />);
    const faces = screen.getAllByRole('button', { name: 'ui:avatar.enlarge' });
    expect(faces).toHaveLength(1);
    await fireEvent.press(faces[0] as never);
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/u/[handle]',
      params: { handle: 'volpe.viola' },
    });
    await fireEvent(faces[0] as never, 'longPress');
    expect(useAvatarViewer.getState().photo).toEqual({
      uri: 'https://signed.test/a/u1',
      cacheKey: 'u1',
    });
  });
});
