import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { EnlargeablePhoto } from './EnlargeablePhoto';

const photo = { uri: 'https://signed.test/a', cacheKey: 'u2' };
const face = <Text>faccia</Text>;

describe('EnlargeablePhoto', () => {
  beforeEach(() => useAvatarViewer.getState().close());

  it('senza storia il tocco ingrandisce la foto e non c’è anello', async () => {
    await render(
      <EnlargeablePhoto photo={photo} size={86}>
        {face}
      </EnlargeablePhoto>,
    );
    expect(screen.queryByTestId('story-ring-new')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'profile:avatar.enlarge' }));
    expect(useAvatarViewer.getState().photo).toEqual(photo);
  });

  describe('con una storia (come IG)', () => {
    it('mostra l’anello colorato se non vista, grigio se vista', async () => {
      const { rerender } = await render(
        <EnlargeablePhoto photo={photo} size={86} story={{ seen: false, onOpen: jest.fn() }}>
          {face}
        </EnlargeablePhoto>,
      );
      expect(screen.getByTestId('story-ring-new', { includeHiddenElements: true })).toBeTruthy();
      await rerender(
        <EnlargeablePhoto photo={photo} size={86} story={{ seen: true, onOpen: jest.fn() }}>
          {face}
        </EnlargeablePhoto>,
      );
      expect(screen.getByTestId('story-ring-seen', { includeHiddenElements: true })).toBeTruthy();
    });

    it('il tocco apre la storia, non la foto', async () => {
      const onOpen = jest.fn();
      await render(
        <EnlargeablePhoto photo={photo} size={86} story={{ seen: false, onOpen }}>
          {face}
        </EnlargeablePhoto>,
      );
      await fireEvent.press(screen.getByRole('button', { name: 'profile:avatar.openStory' }));
      expect(onOpen).toHaveBeenCalledTimes(1);
      expect(useAvatarViewer.getState().photo).toBeNull();
    });

    it('la pressione lunga ingrandisce la foto', async () => {
      const onLongPress = jest.fn();
      await render(
        <EnlargeablePhoto
          photo={photo}
          size={86}
          onLongPress={onLongPress}
          story={{ seen: false, onOpen: jest.fn() }}
        >
          {face}
        </EnlargeablePhoto>,
      );
      await fireEvent(
        screen.getByRole('button', { name: 'profile:avatar.openStory' }),
        'longPress',
      );
      expect(useAvatarViewer.getState().photo).toEqual(photo);
      expect(onLongPress).not.toHaveBeenCalled();
    });

    it('la storia si apre anche senza foto (solo iniziale)', async () => {
      const onOpen = jest.fn();
      await render(
        <EnlargeablePhoto size={86} story={{ seen: false, onOpen }}>
          {face}
        </EnlargeablePhoto>,
      );
      await fireEvent.press(screen.getByRole('button', { name: 'profile:avatar.openStory' }));
      expect(onOpen).toHaveBeenCalledTimes(1);
    });
  });
});
