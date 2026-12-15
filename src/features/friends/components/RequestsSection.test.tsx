import { fireEvent, render, screen } from '@testing-library/react-native';

import type { Follower, FollowRequest } from '../api';

import { RequestsSection } from './RequestsSection';

const request: FollowRequest = {
  userId: 'u1',
  handle: 'volpe.viola',
  ageBand: '18-24',
  gender: 'female',
  isCreator: false,
  requestedAt: '2026-12-15T10:00:00Z',
};

let mockRequests: FollowRequest[] = [];
let mockFollowers: Follower[] = [];
const mockAccept = jest.fn();
const mockDecline = jest.fn();
const mockRun = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../hooks', () => ({
  useFollowRequests: () => ({ data: mockRequests }),
  useFollowers: () => ({ data: mockFollowers }),
  useAcceptFollow: () => ({
    mutate: (userId: string) => {
      mockAccept(userId);
      mockRequests = mockRequests.filter((r) => r.userId !== userId);
    },
  }),
  useDeclineFollow: () => ({ mutate: mockDecline }),
}));
jest.mock('../useFollowActions', () => ({
  useFollowActions: () => ({ run: mockRun, errorCode: null }),
}));

const acceptButton = 'friends:requests.a11yAccept({"handle":"@volpe.viola"})';

describe('RequestsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRequests = [request];
    mockFollowers = [];
  });

  it('dopo Accetta la persona resta in lista con "Segui anche tu"', async () => {
    const { rerender } = await render(<RequestsSection />);
    await fireEvent.press(screen.getByRole('button', { name: acceptButton }));
    expect(mockAccept).toHaveBeenCalledWith('u1');
    await rerender(<RequestsSection />);
    expect(screen.getByText('ui:follow.followBack')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: acceptButton })).toBeNull();
  });

  it('"Segui anche tu" manda subito la richiesta e mostra "Richiesta inviata"', async () => {
    const { rerender } = await render(<RequestsSection />);
    await fireEvent.press(screen.getByRole('button', { name: acceptButton }));
    await rerender(<RequestsSection />);
    await fireEvent.press(screen.getByText('ui:follow.followBack'));
    expect(mockRun).toHaveBeenCalledWith('u1', 'request');
    expect(screen.getByText('ui:follow.requested')).toBeOnTheScreen();
  });

  it('se lo seguivo già, dopo Accetta mostra "Seguito"', async () => {
    const { rerender } = await render(<RequestsSection />);
    await fireEvent.press(screen.getByRole('button', { name: acceptButton }));
    mockFollowers = [{ ...request, iFollow: true, followedAt: '2026-12-15T10:01:00Z' }];
    await rerender(<RequestsSection />);
    expect(screen.getByText('ui:follow.following')).toBeOnTheScreen();
  });

  it('toccando chi chiede si apre il suo profilo', async () => {
    await render(<RequestsSection />);
    await fireEvent.press(
      screen.getByRole('link', { name: 'ui:profileLink.open({"handle":"@volpe.viola"})' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/u/volpe.viola');
  });

  it('senza richieste né accettati non mostra nulla', async () => {
    mockRequests = [];
    await render(<RequestsSection />);
    expect(screen.queryByText('friends:requests.title')).toBeNull();
  });
});
