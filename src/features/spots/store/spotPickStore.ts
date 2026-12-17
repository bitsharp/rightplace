import { create } from 'zustand';

type SpotPickState = {
  // true while the map shows the centre pin to place a new night (started by the "+" of the tab bar).
  picking: boolean;
  start: () => void;
  stop: () => void;
};

// UI only, never persisted: the tab bar and the map screen are siblings, this is how they talk.
export const useSpotPick = create<SpotPickState>()((set) => ({
  picking: false,
  start: () => set({ picking: true }),
  stop: () => set({ picking: false }),
}));
