import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Connection } from '../api';
import { UserConnectionsScreen } from './UserConnectionsScreen';

const mockPush = jest.fn();
const mockRun = jest.fn();
let mockRows: Connection[] | undefined = [];
let mockError = false;

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  router: { canGoBack: () => true, back: jest.fn(), replace: jest.fn() },
}));
jest.mock('../hooks', () => ({
  usePublicProfile: () => ({ data: { userId: 'a1', handle: 'lince.rosso' } }),
  useUserConnections: () => ({ data: mockRows, isError: mockError }),
}));
jest.mock('../useFollowActions', () => ({
  useFollowActions: () => ({ run: mockRun, errorCode: null }),
}));

const row = (overrides: Partial<Connection>): Connection => ({
  userId: 'u1',
  handle: 'volpe.viola',
  ageBand: '18-24',
  gender: 'female',
  isCreator: false,
  followState: 'none',
  followsMe: false,
  isMe: false,
  ...overrides,
});

describe('UserConnectionsScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockError = false;
    mockRows = [row({}), row({ userId: 'me', handle: 'gatto.blu', isMe: true })];
  });

  it('mostra il titolo della lista e le persone, senza bottone di follow su di me', async () => {
    await render(<UserConnectionsScreen handle="lince.rosso" list="followers" />);
    expect(
      screen.getByText('friends:connections.followersTitle({"handle":"@lince.rosso"})'),
    ).toBeOnTheScreen();
    expect(screen.getByText('@volpe.viola')).toBeOnTheScreen();
    expect(screen.getByText('@gatto.blu')).toBeOnTheScreen();
    expect(screen.getAllByRole('button', { name: /follow.a11yRequest/ })).toHaveLength(1);
  });

  it('dalla lista posso chiedere di seguire', async () => {
    await render(<UserConnectionsScreen handle="lince.rosso" list="following" />);
    await fireEvent.press(screen.getByRole('button', { name: /follow.a11yRequest/ }));
    expect(mockRun).toHaveBeenCalledWith('u1', 'request');
  });

  it('il tocco su una persona apre il suo profilo, su di me il mio', async () => {
    await render(<UserConnectionsScreen handle="lince.rosso" list="followers" />);
    await fireEvent.press(screen.getByText('@volpe.viola'));
    expect(mockPush).toHaveBeenCalledWith('/u/volpe.viola');
    await fireEvent.press(screen.getByText('@gatto.blu'));
    expect(mockPush).toHaveBeenCalledWith('/profile');
  });

  it('se il server non apre la lista lo dice (profilo privato)', async () => {
    mockRows = undefined;
    mockError = true;
    await render(<UserConnectionsScreen handle="lince.rosso" list="followers" />);
    expect(screen.getByText('friends:connections.closed')).toBeOnTheScreen();
  });

  it('una lista vuota ha il suo messaggio', async () => {
    mockRows = [];
    await render(<UserConnectionsScreen handle="lince.rosso" list="following" />);
    expect(screen.getByText('friends:connections.empty')).toBeOnTheScreen();
  });
});
