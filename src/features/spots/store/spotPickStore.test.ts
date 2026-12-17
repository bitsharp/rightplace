import { useSpotPick } from './spotPickStore';

describe('useSpotPick', () => {
  beforeEach(() => useSpotPick.getState().stop());

  it('parte spento', () => {
    expect(useSpotPick.getState().picking).toBe(false);
  });

  it('start accende la scelta del punto, stop la spegne', () => {
    useSpotPick.getState().start();
    expect(useSpotPick.getState().picking).toBe(true);
    useSpotPick.getState().stop();
    expect(useSpotPick.getState().picking).toBe(false);
  });
});
