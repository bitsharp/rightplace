import { nextStep, TOUR_STEPS, type TourStepId } from './steps';

describe('nextStep', () => {
  it('restituisce il primo fumetto non visto della schermata, nell’ordine del piano', () => {
    expect(nextStep('map', [])).toBe('map.hotSpot');
    expect(nextStep('map', ['map.hotSpot'])).toBe('topbar.plus');
    expect(nextStep('map', ['map.hotSpot', 'topbar.plus'])).toBeNull();
  });

  it('salta i fumetti già visti anche se non sono in ordine', () => {
    expect(nextStep('map', ['topbar.plus'])).toBe('map.hotSpot');
    expect(nextStep('venue', ['venue.declare'])).toBe('venue.bands');
  });

  it('restituisce null quando tutti i fumetti della schermata sono stati visti', () => {
    expect(nextStep('venue', ['venue.declare', 'venue.bands'])).toBeNull();
  });

  it('il selettore Mappe/Amici non esiste più nel piano', () => {
    expect(TOUR_STEPS.map((step) => step.id as string)).not.toContain('map.viewToggle');
  });

  it('non guarda i fumetti delle altre schermate', () => {
    expect(nextStep('chat', ['map.hotSpot'])).toBe('chat.night');
  });

  it('ogni fumetto appartiene a una sola schermata ed esiste una volta sola', () => {
    const ids: TourStepId[] = TOUR_STEPS.map((step) => step.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
