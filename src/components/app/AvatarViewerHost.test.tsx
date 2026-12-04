import { act, render, screen } from '@testing-library/react-native';
import { View } from 'react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { AvatarViewerHost } from './AvatarViewerHost';

const photo = (id: string) => ({ uri: `https://signed.test/${id}`, cacheKey: id });

beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

describe('AvatarViewerHost', () => {
  it('senza foto aperta non monta nessun viewer', async () => {
    await render(<AvatarViewerHost />);
    expect(screen.queryByTestId('photo-viewer-modal')).toBeNull();
  });

  it('apre la foto richiesta a schermo intero, una sola foto, senza pagine in più', async () => {
    await render(<AvatarViewerHost />);
    await act(async () => useAvatarViewer.getState().open(photo('u1')));
    expect(screen.getAllByTestId('photo-viewer-modal')).toHaveLength(1);
    expect(screen.getByTestId('photo-viewer-list').props.data).toEqual([
      expect.objectContaining({ uri: 'https://signed.test/u1', cacheKey: 'u1' }),
    ]);
  });

  it('con due host (radice e un Modal annidato) monta un solo viewer: quello del Modal in primo piano', async () => {
    await render(
      <View>
        <AvatarViewerHost />
        <View>
          <AvatarViewerHost />
        </View>
      </View>,
    );
    await act(async () => useAvatarViewer.getState().open(photo('u2')));
    expect(screen.getAllByTestId('photo-viewer-modal')).toHaveLength(1);
  });

  it('quando l’host annidato sparisce il viewer si chiude e la radice non lo riapre da sola', async () => {
    const { rerender } = await render(
      <View>
        <AvatarViewerHost />
        <AvatarViewerHost />
      </View>,
    );
    await act(async () => useAvatarViewer.getState().open(photo('u2')));
    await rerender(
      <View>
        <AvatarViewerHost />
      </View>,
    );
    expect(screen.queryByTestId('photo-viewer-modal')).toBeNull();
  });

  it('chiudere il viewer (tasto indietro) svuota lo stato', async () => {
    await render(<AvatarViewerHost />);
    await act(async () => useAvatarViewer.getState().open(photo('u1')));
    await act(async () => screen.getByTestId('photo-viewer-modal').props.onRequestClose());
    expect(useAvatarViewer.getState().photo).toBeNull();
  });
});
