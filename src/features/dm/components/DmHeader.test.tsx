import { fireEvent, render, screen } from '@testing-library/react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { DmHeader } from './DmHeader';

const photo = { uri: 'https://signed.test/a/v', cacheKey: 'u-volpe' };

beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

describe('DmHeader: la foto dell’amico', () => {
  it('il tocco apre il profilo, la pressione lunga ingrandisce la foto', async () => {
    const onOpenProfile = jest.fn();
    await render(
      <DmHeader
        handle="volpe.viola"
        avatarPhoto={photo}
        onBack={jest.fn()}
        onOpenProfile={onOpenProfile}
      />,
    );
    const face = screen.getByRole('button', { name: 'ui:avatar.enlarge' });
    await fireEvent.press(face);
    expect(onOpenProfile).toHaveBeenCalledTimes(1);
    await fireEvent(face, 'longPress');
    expect(useAvatarViewer.getState().photo).toEqual(photo);
  });

  it('con la sola iniziale non c’è nulla da ingrandire', async () => {
    await render(<DmHeader handle="volpe.viola" onBack={jest.fn()} onOpenProfile={jest.fn()} />);
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
  });
});
