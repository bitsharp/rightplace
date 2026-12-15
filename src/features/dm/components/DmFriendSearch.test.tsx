import { fireEvent, render, screen } from '@testing-library/react-native';

import { DmFriendSearch } from './DmFriendSearch';

const mockStart = jest.fn();
jest.mock('@/features/friends/hooks', () => ({
  useFollowing: () => ({ data: [{ userId: 'u1', handle: 'lince.rosso' }] }),
  useFollowers: () => ({ data: [{ userId: 'u2', handle: 'volpe.viola' }] }),
}));
jest.mock('../useStartDm', () => ({
  useStartDm: () => ({ start: mockStart, error: null, isPending: false }),
}));

const field = () => screen.getByLabelText('dm:search.label');

describe('DmFriendSearch', () => {
  beforeEach(() => jest.clearAllMocks());

  it('a campo vuoto non mostra risultati e lascia vedere il resto', async () => {
    const onActiveChange = jest.fn();
    await render(<DmFriendSearch onActiveChange={onActiveChange} />);
    expect(screen.queryByText('@lince.rosso')).toBeNull();
    expect(onActiveChange).not.toHaveBeenCalledWith(true);
  });

  it('scrivendo trova gli amici e il tocco apre la conversazione', async () => {
    const onActiveChange = jest.fn();
    await render(<DmFriendSearch onActiveChange={onActiveChange} />);
    await fireEvent.changeText(field(), 'volpe');
    expect(onActiveChange).toHaveBeenLastCalledWith(true);
    await fireEvent.press(
      screen.getByRole('button', { name: 'dm:search.a11yWrite({"handle":"@volpe.viola"})' }),
    );
    expect(mockStart).toHaveBeenCalledWith({ userId: 'u2', handle: 'volpe.viola' });
  });

  it('senza amici con quel nome lo dice', async () => {
    await render(<DmFriendSearch onActiveChange={jest.fn()} />);
    await fireEvent.changeText(field(), 'zebra');
    expect(screen.getByText('dm:search.empty')).toBeOnTheScreen();
  });
});
