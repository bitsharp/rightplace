import { create } from 'zustand';

import type { AvatarPhoto } from './Avatar';

type ViewerState = {
  // The photo open full screen: a signed URL the server already granted to this viewer (principle 1), kept in
  // memory only and dropped on close or sign-out.
  photo: AvatarPhoto | null;
  // Mounted viewer hosts, in mount order. A RN Modal cannot be presented over another Modal from the outside, so the
  // root and every Modal that shows avatars (sheets, the story screen) mount a host; only the last one is active.
  hosts: string[];
  open: (photo: AvatarPhoto) => void;
  close: () => void;
  register: (hostId: string) => void;
  unregister: (hostId: string) => void;
};

export const useAvatarViewer = create<ViewerState>((set) => ({
  photo: null,
  hosts: [],
  open: (photo) => set({ photo }),
  close: () => set({ photo: null }),
  register: (hostId) => set((state) => ({ hosts: [...state.hosts, hostId] })),
  unregister: (hostId) =>
    set((state) => {
      const hosts = state.hosts.filter((id) => id !== hostId);
      const wasActive = state.hosts.at(-1) === hostId;
      return { hosts, photo: wasActive ? null : state.photo };
    }),
}));
