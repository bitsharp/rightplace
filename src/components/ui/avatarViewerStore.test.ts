import { useAvatarViewer } from './avatarViewerStore';

const photo = (id: string) => ({ uri: `https://signed.test/${id}`, cacheKey: id });
const reset = () => useAvatarViewer.setState({ photo: null, hosts: [] });

describe('avatarViewerStore', () => {
  beforeEach(reset);

  it('open tiene la foto in memoria e close la toglie', () => {
    useAvatarViewer.getState().open(photo('u1'));
    expect(useAvatarViewer.getState().photo).toEqual(photo('u1'));
    useAvatarViewer.getState().close();
    expect(useAvatarViewer.getState().photo).toBeNull();
  });

  it('un solo host è attivo: l’ultimo registrato (quello dentro il Modal in primo piano)', () => {
    const { register } = useAvatarViewer.getState();
    register('root');
    register('sheet');
    expect(useAvatarViewer.getState().hosts.at(-1)).toBe('sheet');
  });

  it('quando l’host attivo sparisce mentre la foto è aperta, la foto si chiude', () => {
    const { register, unregister, open } = useAvatarViewer.getState();
    register('root');
    register('sheet');
    open(photo('u1'));
    unregister('sheet');
    expect(useAvatarViewer.getState().photo).toBeNull();
    expect(useAvatarViewer.getState().hosts).toEqual(['root']);
  });

  it('se sparisce un host non attivo la foto resta aperta', () => {
    const { register, unregister, open } = useAvatarViewer.getState();
    register('root');
    register('sheet');
    open(photo('u1'));
    unregister('root');
    expect(useAvatarViewer.getState().photo).toEqual(photo('u1'));
  });
});
