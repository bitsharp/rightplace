import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { AvatarViewerHost } from '@/components/app/AvatarViewerHost';
import { useAvatarViewer } from '@/components/ui/avatarViewerStore';
import type { ProfileSummary } from '@/features/profile/summary/api';

import type { SearchResult } from '../api';
import { PublicProfileHeader } from './PublicProfileHeader';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));

const person: SearchResult = {
  userId: 'u1',
  handle: 'volpe.viola',
  ageBand: '25-34',
  gender: 'female',
  isCreator: false,
  followState: 'accepted',
  followsMe: false,
  tonightVenueId: null,
  tonightVenueName: null,
};

const baseSummary: ProfileSummary = {
  handle: 'volpe.viola',
  ageBand: '25-34',
  gender: 'female',
  isCreator: false,
  followersCount: 1,
  followingCount: 1,
  postsCount: 1,
  isMe: false,
  followState: 'accepted',
  bio: null,
};
const onMore = jest.fn();
const renderHeader = (avatarPhoto?: { uri: string; cacheKey: string }, onMessage?: () => void) =>
  render(
    <>
      <PublicProfileHeader
        person={person}
        summary={null}
        avatarPhoto={avatarPhoto}
        onAction={jest.fn()}
        onMore={onMore}
        onMessage={onMessage}
      />
      <AvatarViewerHost />
    </>,
  );

const renderWithBio = (bio: string | null) =>
  render(
    <PublicProfileHeader
      person={person}
      summary={{ ...baseSummary, bio }}
      onAction={jest.fn()}
      onMore={onMore}
    />,
  );

describe('PublicProfileHeader', () => {
  beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

  it('toccando la foto visibile la apre a schermo intero', async () => {
    await renderHeader({ uri: 'https://signed.test/u1', cacheKey: 'u1' });
    await fireEvent.press(screen.getByRole('button', { name: 'profile:avatar.enlarge' }));
    expect(screen.getByTestId('photo-viewer-list').props.data).toEqual([
      expect.objectContaining({ uri: 'https://signed.test/u1' }),
    ]);
  });

  it('con la sola iniziale non c’è nulla da ingrandire', async () => {
    await renderHeader();
    expect(screen.queryByRole('button', { name: 'profile:avatar.enlarge' })).toBeNull();
    expect(screen.queryByTestId('photo-viewer-list')).toBeNull();
  });

  it('mostra la descrizione quando il server l’ha concessa', async () => {
    await renderWithBio('Rooftop il sabato');
    expect(screen.getByText('Rooftop il sabato')).toBeOnTheScreen();
  });

  it('senza descrizione concessa non disegna nulla', async () => {
    await renderWithBio(null);
    expect(screen.queryByTestId('profile-bio')).toBeNull();
  });

  it('segnala o blocca è un bottone icona quadrato con etichetta accessibile che apre l’azione', async () => {
    await renderHeader();
    const more = screen.getByRole('button', { name: 'friends:publicProfile.more' });
    expect(StyleSheet.flatten(more.props.style)).toMatchObject({ width: 44, height: 44 });
    await fireEvent.press(more);
    expect(onMore).toHaveBeenCalledTimes(1);
  });

  it('follow e Messaggio si dividono la riga e i label non vanno a capo', async () => {
    await renderHeader(undefined, jest.fn());
    const message = screen.getByText('dm:profile.message');
    expect(message.props.numberOfLines).toBe(1);
    // The slot that holds the button (it is also the anchor of the guide) takes half of the row.
    expect(StyleSheet.flatten(screen.getByTestId('message-slot').props.style)).toMatchObject({
      flex: 1,
    });
    expect(screen.getByText('ui:follow.following').props.numberOfLines).toBe(1);
  });

  it('con i contatori concessi dal server apre follower e seguiti dell’amico', async () => {
    await renderWithBio(null);
    await fireEvent.press(
      screen.getByRole('button', { name: 'profile:header.a11yFollowers({"count":1})' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/connections/volpe.viola?list=followers');
    await fireEvent.press(
      screen.getByRole('button', { name: 'profile:header.a11yFollowing({"count":1})' }),
    );
    expect(mockPush).toHaveBeenCalledWith('/connections/volpe.viola?list=following');
  });

  it('senza contatori concessi i numeri non sono link', async () => {
    await renderHeader();
    expect(screen.queryByRole('button', { name: /a11yFollowers/ })).toBeNull();
  });

  it('con una storia da vedere la foto ha l’anello e il tocco apre la storia', async () => {
    const onOpen = jest.fn();
    await render(
      <PublicProfileHeader
        person={person}
        summary={baseSummary}
        onAction={jest.fn()}
        onMore={jest.fn()}
        story={{ seen: false, onOpen }}
      />,
    );
    expect(screen.getByTestId('story-ring-new', { includeHiddenElements: true })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'profile:avatar.openStory' }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
