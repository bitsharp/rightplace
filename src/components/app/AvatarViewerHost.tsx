import { useEffect, useId } from 'react';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import { PhotoViewer } from './PhotoViewer';

// The single place that draws a profile photo full screen. Avatars anywhere only call the store (`enlarge` prop of
// Avatar), so a list of fifty faces mounts no viewer at all. Mount one host at the root and one inside every Modal
// that shows avatars: the last mounted is the active one, so exactly one viewer exists at a time.
export function AvatarViewerHost() {
  const hostId = useId();
  const register = useAvatarViewer((state) => state.register);
  const unregister = useAvatarViewer((state) => state.unregister);
  const photo = useAvatarViewer((state) => state.photo);
  const close = useAvatarViewer((state) => state.close);
  const active = useAvatarViewer((state) => state.hosts.at(-1) === hostId);
  useEffect(() => {
    register(hostId);
    return () => unregister(hostId);
  }, [hostId, register, unregister]);
  const shown = active && photo ? photo : null;
  return (
    <PhotoViewer
      photos={shown ? [{ id: shown.cacheKey, uri: shown.uri, cacheKey: shown.cacheKey }] : []}
      index={shown ? 0 : null}
      onClose={close}
    />
  );
}
