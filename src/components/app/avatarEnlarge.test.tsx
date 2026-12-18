import { fireEvent, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { AvatarViewerHost } from './AvatarViewerHost';
import { FriendFaces } from './FriendFaces';
import { FriendRow } from './FriendRow';
import { LikerRows } from './LikerRows';
import { LikeSummary } from './LikeSummary';
import { MessageBubble } from './MessageBubble';
import { PostCard } from './PostCard';
import { TopBar } from './TopBar';

// Where the photo of a person is drawn (not the map markers) it can be enlarged: on a long press where the tap
// already opens something, on a tap where it does nothing; with only the initial there is nothing to enlarge.
const photoOf = (id: string) => ({ uri: `https://signed.test/a/${id}`, cacheKey: id });
const open = () => useAvatarViewer.getState().photo;
const enlarge = () => screen.getByRole('button', { name: 'ui:avatar.enlarge' });

beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

const post = {
  handle: 'volpe.viola',
  meta: 'Arena Club',
  tone: 'going' as const,
  daysLeft: 6,
  likeCount: 0,
  liked: false,
  commentCount: 0,
  onToggleLike: jest.fn(),
  onOpenComments: jest.fn(),
};

describe('post e feed', () => {
  it('l’autore con il profilo apribile: tocco apre il profilo, pressione lunga ingrandisce', async () => {
    const onOpenAuthor = jest.fn();
    await render(<PostCard {...post} avatarPhoto={photoOf('u1')} onOpenAuthor={onOpenAuthor} />);
    await fireEvent.press(enlarge());
    expect(onOpenAuthor).toHaveBeenCalledTimes(1);
    expect(open()).toBeNull();
    await fireEvent(enlarge(), 'longPress');
    expect(open()).toEqual(photoOf('u1'));
  });

  it('senza profilo da aprire il tocco ingrandisce', async () => {
    await render(<PostCard {...post} avatarPhoto={photoOf('u1')} />);
    await fireEvent.press(enlarge());
    expect(open()).toEqual(photoOf('u1'));
  });

  it('con la sola iniziale non succede nulla', async () => {
    await render(<PostCard {...post} onOpenAuthor={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
  });
});

describe('righe dei like', () => {
  it('l’avatarino di chi ha messo like: la riga apre l’elenco, la pressione lunga ingrandisce', async () => {
    const onPress = jest.fn();
    await render(
      <LikeSummary
        label="1 like"
        accessibilityLabel="apri"
        topLiker={{ handle: 'orso.verde' }}
        photo={photoOf('u9')}
        onPress={onPress}
      />,
    );
    await fireEvent.press(enlarge());
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent(enlarge(), 'longPress');
    expect(open()).toEqual(photoOf('u9'));
  });

  it('l’elenco di chi ha messo like: ogni foto si ingrandisce con la pressione lunga, la sua', async () => {
    const onOpenProfile = jest.fn();
    await render(
      <>
        <LikerRows
          likers={[
            { userId: 'a', handle: 'a.uno' },
            { userId: 'b', handle: 'b.due' },
            { userId: 'c', handle: 'c.tre' },
          ]}
          avatarUrls={{ a: 'https://signed.test/a/a', c: 'https://signed.test/a/c' }}
          onOpenProfile={onOpenProfile}
        />
        <AvatarViewerHost />
      </>,
    );
    const faces = screen.getAllByRole('button', { name: 'ui:avatar.enlarge' });
    expect(faces).toHaveLength(2);
    await fireEvent.press(faces[1] as never);
    expect(onOpenProfile).toHaveBeenCalledWith('c.tre');
    await fireEvent(faces[1] as never, 'longPress');
    expect(open()).toEqual(photoOf('c'));
    expect(screen.getAllByTestId('photo-viewer-modal')).toHaveLength(1);
    expect(screen.getByTestId('photo-viewer-list').props.data).toEqual([
      expect.objectContaining({ uri: 'https://signed.test/a/c' }),
    ]);
  });
});

describe('righe di persone', () => {
  const row = (extra: Record<string, unknown> = {}) => (
    <FriendRow
      handle="volpe.viola"
      meta="25–34 · Donna"
      followState="accepted"
      onAction={jest.fn()}
      {...extra}
    />
  );

  it('amici/follower/seguiti: il tocco sulla riga apre il profilo, la pressione lunga sulla foto ingrandisce', async () => {
    const onPress = jest.fn();
    await render(row({ avatarPhoto: photoOf('u1'), onPress }));
    await fireEvent.press(enlarge());
    expect(onPress).toHaveBeenCalledTimes(1);
    await fireEvent(enlarge(), 'longPress');
    expect(open()).toEqual(photoOf('u1'));
  });

  it('una riga senza azione sul tocco ingrandisce col tocco', async () => {
    await render(row({ avatarPhoto: photoOf('u1') }));
    await fireEvent.press(enlarge());
    expect(open()).toEqual(photoOf('u1'));
  });

  it('nelle ricerche e nelle richieste c’è solo l’iniziale: nessun effetto', async () => {
    await render(row());
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
    expect(open()).toBeNull();
  });
});

describe('volti degli amici (lista della mappa, amici della serata, dettaglio locale)', () => {
  const friends = [
    { userId: 'u-volpe', handle: 'volpe.viola' },
    { userId: 'u-orso', handle: 'orso.grigio' },
  ];

  it('con il link al profilo: pressione lunga ingrandisce la foto giusta, tocco apre il profilo', async () => {
    const onPressFace = jest.fn();
    await render(
      <FriendFaces
        friends={friends}
        urls={{ 'u-volpe': 'https://signed.test/a/v', 'u-orso': 'https://signed.test/a/o' }}
        onPressFace={onPressFace}
      />,
    );
    const faces = screen.getAllByRole('button', { name: 'ui:avatar.enlarge' });
    await fireEvent.press(faces[1] as never);
    expect(onPressFace).toHaveBeenCalledWith('orso.grigio');
    await fireEvent(faces[1] as never, 'longPress');
    expect(open()).toEqual({ uri: 'https://signed.test/a/o', cacheKey: 'u-orso' });
  });

  it('i marker della mappa (volti senza link) restano inerti', async () => {
    await render(<FriendFaces friends={friends} urls={{ 'u-volpe': 'https://signed.test/a/v' }} />);
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
  });
});

describe('barra in alto: il mio avatar e le storie', () => {
  const base = {
    handle: 'lince.rosso',
    hasNews: false,
    chatUnread: 0,
    onOpenChat: jest.fn(),
    onOpenProfile: jest.fn(),
    onOpenNews: jest.fn(),
    onOpenFeedback: jest.fn(),
    onOpenStory: jest.fn(),
  };

  it('il mio avatar: tocco apre il profilo, pressione lunga ingrandisce la mia foto', async () => {
    const onOpenProfile = jest.fn();
    await render(
      <TopBar {...base} onOpenProfile={onOpenProfile} myPhoto={photoOf('me')} stories={[]} />,
    );
    await fireEvent.press(enlarge());
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
    await fireEvent(enlarge(), 'longPress');
    expect(open()).toEqual(photoOf('me'));
  });

  it('anello delle storie: tocco apre la storia, pressione lunga sul volto ingrandisce', async () => {
    const onOpenStory = jest.fn();
    await render(
      <TopBar
        {...base}
        onOpenStory={onOpenStory}
        stories={[
          {
            id: 's1',
            handle: 'volpe.viola',
            initial: 'V',
            tone: 'going',
            photo: photoOf('u-volpe'),
          },
          { id: 's2', handle: 'orso.verde', initial: 'O', tone: 'going' },
        ]}
      />,
    );
    await fireEvent.press(enlarge());
    expect(onOpenStory).toHaveBeenCalledWith('s1');
    await fireEvent(enlarge(), 'longPress');
    expect(open()).toEqual(photoOf('u-volpe'));
  });
});

describe('chat di serata e DM: il volto vicino all’handle', () => {
  it('nelle bolle degli altri il tocco sul volto ingrandisce (non fa altro)', async () => {
    await render(
      <MessageBubble
        author="other"
        senderName="@volpe.viola"
        senderAvatar={{ initial: 'v', photo: photoOf('u-volpe') }}
        content={{ kind: 'text', text: 'ciao' }}
      />,
    );
    await fireEvent.press(enlarge());
    expect(open()).toEqual(photoOf('u-volpe'));
  });

  it('con la sola iniziale la bolla non ha nulla da ingrandire', async () => {
    await render(
      <MessageBubble
        author="other"
        senderName="@volpe.viola"
        senderAvatar={{ initial: 'v' }}
        content={{ kind: 'text', text: 'ciao' }}
      />,
    );
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
  });
});

describe('un solo viewer', () => {
  it('cinquanta volti in elenco e nessun viewer montato finché non se ne ingrandisce uno', async () => {
    const likers = Array.from({ length: 50 }, (_, i) => ({ userId: `u${i}`, handle: `p.${i}` }));
    const urls = Object.fromEntries(
      likers.map((l) => [l.userId, `https://signed.test/a/${l.userId}`]),
    );
    await render(
      <View>
        <LikerRows likers={likers} avatarUrls={urls} onOpenProfile={jest.fn()} />
        <AvatarViewerHost />
      </View>,
    );
    expect(screen.queryByTestId('photo-viewer-modal')).toBeNull();
    await fireEvent(
      screen.getAllByRole('button', { name: 'ui:avatar.enlarge' })[7] as never,
      'longPress',
    );
    expect(screen.getAllByTestId('photo-viewer-modal')).toHaveLength(1);
  });
});
