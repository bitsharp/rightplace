import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { seedFeedBackend } from '@/test/feedBackend';
import { createQueryWrapper } from '@/test/queryWrapper';

import { NewPostScreen } from './NewPostScreen';

// The Modal is the native boundary: the stand-in exposes the props the screen gives the sheet.
let sheetProps: { onPick: (s: 'camera' | 'library') => void; onDismiss: () => void } | null = null;
jest.mock('@/components/app/PhotoSourceSheet', () => ({
  PhotoSourceSheet: (props: typeof sheetProps) => {
    sheetProps = props;
    return null;
  },
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ canGoBack: () => true, back: jest.fn(), replace: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('@/features/auth/useSession', () => ({
  useSession: () => ({ userId: 'me', profile: { handle: 'lince.rosso' } }),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true, assets: null })),
  VideoExportPreset: { H264_1280x720: 6 },
}));
jest.mock('@/components/app/VideoClip', () => ({
  VideoClip: ({ uri }: { uri: string }) => {
    const { Text } = jest.requireActual<typeof import('react-native')>('react-native');
    return <Text testID="video-preview">{uri}</Text>;
  },
}));

jest.mock('@/lib/photos/photos', () => ({
  ...jest.requireActual('@/lib/photos/photos'),
  preparePhoto: jest.fn(async () => 'file:///clean.jpg'),
  flipPhoto: jest.fn(async () => 'file:///flipped.jpg'),
}));

describe('NewPostScreen', () => {
  it('nell’anteprima "Ribalta" raddrizza una selfie specchiata', async () => {
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
      canceled: false,
      assets: [{ uri: 'file:///original.jpg', width: 100, height: 100 }],
    } as never);
    seedFeedBackend({ target: {} });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    await fireEvent.press(await screen.findByRole('button', { name: 'post:photo.add' }));
    await act(async () => sheetProps?.onPick('library'));
    await act(async () => sheetProps?.onDismiss());
    const flip = await screen.findByRole('button', { name: 'post:photo.flip' });
    await fireEvent.press(flip);
    await waitFor(() =>
      expect(screen.getByLabelText('post:photo.preview')).toHaveProp('source', [
        { uri: 'file:///flipped.jpg' },
      ]),
    );
  });

  it('su iOS il foglio rilascia il selettore solo con onDismiss', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');
    seedFeedBackend({ target: {} });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    await fireEvent.press(await screen.findByRole('button', { name: 'post:photo.add' }));
    await act(async () => sheetProps?.onPick('library'));
    expect(ImagePicker.launchImageLibraryAsync).not.toHaveBeenCalled();
    await act(async () => sheetProps?.onDismiss());
    await waitFor(() => expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1));
  });

  it('Pubblica è disabilitato senza foto né testo, e si abilita scrivendo', async () => {
    seedFeedBackend({ target: {} });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    expect(await screen.findByRole('button', { name: 'post:publish' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('post:caption.label'), '   ');
    expect(screen.getByRole('button', { name: 'post:publish' })).toBeDisabled();
    await fireEvent.changeText(screen.getByLabelText('post:caption.label'), 'ciao');
    expect(screen.getByRole('button', { name: 'post:publish' })).toBeEnabled();
  });

  it('mostra il nome del locale della serata', async () => {
    seedFeedBackend({ target: { venue_name: 'Arena Club' } });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    expect(await screen.findByText('post:venue({"venue":"Arena Club"})')).toBeOnTheScreen();
  });

  it('Pubblica sta dentro l’area scorrevole che gestisce la tastiera', async () => {
    seedFeedBackend({ target: {} });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    const publish = await screen.findByRole('button', { name: 'post:publish' });
    const scroll = screen.getByTestId('screen-scroll');
    expect(scroll.props.bottomOffset).toBeGreaterThan(0);
    expect(within(scroll).getByRole('button', { name: 'post:publish' })).toBe(publish);
  });

  it('dopo aver pubblicato cancella il promemoria "giorno dopo" di quella serata', async () => {
    seedFeedBackend({ target: { night_date: '2026-11-13' } });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    await fireEvent.changeText(await screen.findByLabelText('post:caption.label'), 'ciao');
    await fireEvent.press(screen.getByRole('button', { name: 'post:publish' }));
    await waitFor(() =>
      expect(Notifications.cancelScheduledNotificationAsync).toHaveBeenCalledWith(
        'dayafter:2026-11-13',
      ),
    );
  });

  it('tagga un amico nella storia e lo passa a create_post (Miro, dic 2026)', async () => {
    const backend = seedFeedBackend({
      target: {},
      users: [{ id: 'u2', handle: 'volpe.viola' }],
      accepted: ['u2'],
    });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    await fireEvent.changeText(await screen.findByLabelText('post:caption.label'), 'ciao');
    await fireEvent.press(screen.getByRole('button', { name: 'post:tags.add' }));
    await fireEvent.press(await screen.findByRole('checkbox', { name: /post:tags.person/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'post:tags.done' }));
    expect(screen.getByRole('button', { name: 'post:tags.edit' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'post:publish' }));
    await waitFor(() =>
      expect(backend.created).toEqual([expect.objectContaining({ tagged: ['u2'] })]),
    );
  });

  it('il post parte per i follower e si può rendere pubblico (Miro, dic 2026)', async () => {
    const backend = seedFeedBackend({ target: {} });
    await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
    await fireEvent.changeText(await screen.findByLabelText('post:caption.label'), 'ciao');
    expect(screen.getByText('post:audience.followersBody')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('post:audience.public'));
    expect(screen.getByText('post:audience.publicBody')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'post:publish' }));
    await waitFor(() =>
      expect(backend.created).toEqual([expect.objectContaining({ audience: 'public' })]),
    );
  });

  describe('video dalla galleria (Miro, dic 2026)', () => {
    const clip = (overrides: Record<string, unknown> = {}) =>
      jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValueOnce({
        canceled: false,
        assets: [
          {
            uri: 'file:///clip.mp4',
            width: 720,
            height: 1280,
            duration: 10_000,
            fileSize: 1000,
            mimeType: 'video/mp4',
            ...overrides,
          },
        ],
      } as never);

    it('"Aggiungi video" mostra l’anteprima e abilita Pubblica', async () => {
      clip();
      seedFeedBackend({ target: {} });
      await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
      expect(await screen.findByRole('button', { name: 'post:publish' })).toBeDisabled();
      await fireEvent.press(screen.getByRole('button', { name: 'post:video.add' }));
      expect(await screen.findByTestId('video-preview')).toHaveTextContent('file:///clip.mp4');
      expect(screen.getByRole('button', { name: 'post:publish' })).toBeEnabled();
      await fireEvent.press(screen.getByRole('button', { name: 'post:video.remove' }));
      expect(screen.queryByTestId('video-preview')).toBeNull();
    });

    it('un video troppo lungo non entra e lo spiega', async () => {
      clip({ duration: 90_000 });
      seedFeedBackend({ target: {} });
      await render(<NewPostScreen />, { wrapper: createQueryWrapper().Wrapper });
      await fireEvent.press(await screen.findByRole('button', { name: 'post:video.add' }));
      expect(await screen.findByText('ui:video.tooLong')).toBeOnTheScreen();
      expect(screen.queryByTestId('video-preview')).toBeNull();
    });
  });
});
