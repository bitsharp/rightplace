import { fireEvent, render, screen } from '@testing-library/react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import type { VenueFriend } from '../api';
import { FriendsStrip } from './FriendsStrip';

const friends: VenueFriend[] = [
  { userId: 'u-volpe', handle: 'volpe.viola', ageBand: '18-24', gender: 'female', intent: 'going' },
  { userId: 'u-orso', handle: 'orso.grigio', ageBand: '25-34', gender: 'male', intent: 'maybe' },
];

const many = (count: number): VenueFriend[] =>
  Array.from({ length: count }, (_, index) => ({
    userId: `u-${index}`,
    handle: `amico${index}`,
    ageBand: '18-24',
    gender: 'female' as const,
    intent: 'going' as const,
  }));

const props = { urls: {}, onSeeAll: jest.fn(), onOpenFriend: jest.fn() };

describe('FriendsStrip', () => {
  const profileLabel = (handle: string) => `ui:profileLink.open({"handle":"@${handle}"})`;

  it('titola "I tuoi amici" e mostra i loro volti', async () => {
    await render(<FriendsStrip friends={friends} {...props} />);
    expect(screen.getByText('venue:friends.title')).toBeOnTheScreen();
    expect(screen.getByTestId('friend-faces')).toBeOnTheScreen();
  });

  it('senza amici non disegna nulla: né titolo, né messaggio, né "Vedi tutti"', async () => {
    await render(<FriendsStrip friends={[]} {...props} />);
    expect(screen.toJSON()).toBeNull();
  });

  it('il tocco sul volto apre il profilo di quell’amico', async () => {
    const onOpenFriend = jest.fn();
    await render(<FriendsStrip friends={friends} {...props} onOpenFriend={onOpenFriend} />);
    await fireEvent.press(screen.getByLabelText(profileLabel('volpe.viola')));
    expect(onOpenFriend).toHaveBeenCalledWith('volpe.viola');
  });

  it('non elenca età, genere o stato degli amici: solo i volti', async () => {
    await render(<FriendsStrip friends={friends} {...props} />);
    expect(screen.queryByText('@volpe.viola')).toBeNull();
    expect(screen.queryByText(/venue:friends.meta/)).toBeNull();
    expect(screen.queryByText('ui:intent.goingAction')).toBeNull();
  });

  it('non offre mai di seguire: sono già amici accettati', async () => {
    await render(<FriendsStrip friends={friends} {...props} />);
    expect(screen.queryByText('ui:follow.follow')).toBeNull();
    expect(screen.queryByText('ui:follow.following')).toBeNull();
  });

  it('mostra la foto degli amici che la rendono visibile e l’iniziale degli altri', async () => {
    await render(
      <FriendsStrip friends={friends} {...props} urls={{ 'u-volpe': 'https://signed.test/a/v' }} />,
    );
    expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText('O', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  describe('"Vedi tutti"', () => {
    it('con 6 amici o meno non c’è', async () => {
      await render(<FriendsStrip friends={many(6)} {...props} />);
      expect(screen.queryByRole('button', { name: 'venue:friends.seeAll' })).toBeNull();
    });

    it('con più di 6 amici compare, con il "+N" dei volti nascosti, e apre la lista amici', async () => {
      const onSeeAll = jest.fn();
      await render(<FriendsStrip friends={many(8)} {...props} onSeeAll={onSeeAll} />);
      expect(screen.getByText('+2')).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'venue:friends.seeAll' }));
      expect(onSeeAll).toHaveBeenCalledTimes(1);
    });
  });

  it('un amico senza id (RPC precedente) mostra comunque l’iniziale', async () => {
    const legacy: VenueFriend[] = [{ ...friends[0]!, userId: null }];
    await render(<FriendsStrip friends={legacy} {...props} />);
    expect(screen.getByTestId('friend-faces')).toBeOnTheScreen();
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
  });

  it('i volti si ingrandiscono con la pressione lunga e il tocco apre sempre il profilo', async () => {
    const onOpenFriend = jest.fn();
    await render(
      <FriendsStrip
        friends={friends}
        {...props}
        urls={{ 'u-volpe': 'https://signed.test/a/v' }}
        onOpenFriend={onOpenFriend}
      />,
    );
    const face = screen.getByRole('button', { name: 'ui:avatar.enlarge' });
    await fireEvent.press(face);
    expect(onOpenFriend).toHaveBeenCalledWith('volpe.viola');
    await fireEvent(face, 'longPress');
    expect(useAvatarViewer.getState().photo).toEqual({
      uri: 'https://signed.test/a/v',
      cacheKey: 'u-volpe',
    });
  });
});
