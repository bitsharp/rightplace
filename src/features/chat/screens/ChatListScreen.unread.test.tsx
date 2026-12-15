import { render, screen } from '@testing-library/react-native';

import { useNotificationStore } from '@/features/notifications/store/notificationStore';
import { setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { ChatListScreen } from './ChatListScreen';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('@/features/posts/useTopBar', () => ({
  useTopBar: () => ({
    handle: 'lince.rosso',
    canPost: false,
    hasNews: false,
    stories: [],
    onPost: jest.fn(),
    onOpenProfile: jest.fn(),
    onOpenNews: jest.fn(),
    onOpenFeedback: jest.fn(),
    onOpenStory: jest.fn(),
  }),
}));
jest.mock('@/features/auth/useSession', () => ({
  useSession: () => ({ userId: 'me', profile: { handle: 'lince.rosso' } }),
}));

const room = (roomId: string, venueName: string) => ({
  room_id: roomId,
  venue_id: `v-${roomId}`,
  venue_name: venueName,
  event_id: null,
  event_name: null,
  expires_at: '2026-12-17T05:00:00Z',
  friends_inside: 1,
  photo_count: 0,
  last_kind: 'text',
  last_text: 'ciao',
  last_handle: 'volpe.viola',
  last_at: '2026-12-15T21:00:00Z',
});

describe('ChatListScreen: chat da leggere', () => {
  beforeEach(() => {
    setFakeRpc({
      get_my_chat_rooms: [room('r1', 'Arena Club'), room('r2', 'Terrazza')],
      get_dm_threads: [],
      get_dm_unread_count: 0,
    });
    useNotificationStore.setState({ chatLastReadAt: { r2: '2026-12-15T22:00:00Z' } });
  });

  it('il pallino compare solo sulla chat non ancora letta e la sezione dice quante sono', async () => {
    const { Wrapper } = createQueryWrapper();
    await render(<ChatListScreen />, { wrapper: Wrapper });
    expect(await screen.findAllByTestId('room-unread-dot')).toHaveLength(1);
    expect(
      screen.getByText('dm:tabs.withUnread({"label":"dm:tabs.nights","count":1})'),
    ).toBeOnTheScreen();
  });
});
