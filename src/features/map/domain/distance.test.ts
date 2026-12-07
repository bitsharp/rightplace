import {
  distanceKm,
  formatDistanceKm,
  MAX_SHOWN_DISTANCE_KM,
  roundedDistanceKm,
  shownDistanceKm,
} from './distance';

const DUOMO = { lat: 45.4641, lng: 9.1919 };
const NAVIGLI = { lat: 45.4531, lng: 9.1773 };

describe('distanceKm', () => {
  it('misura la distanza in linea d’aria tra due punti', () => {
    expect(distanceKm(DUOMO, NAVIGLI)).toBeCloseTo(1.5, 0);
  });

  it('è zero tra lo stesso punto', () => {
    expect(distanceKm(DUOMO, DUOMO)).toBe(0);
  });
});

describe('roundedDistanceKm', () => {
  it('arrotonda ai 500 m: la posizione di partenza è già una cella da ~500 m (principio 3)', () => {
    expect(roundedDistanceKm({ lat: 0, lng: 0 }, { lat: 0, lng: 0.0123 })).toBe(1.5);
  });

  it('non scende mai sotto i 500 m: non finge una precisione che non ha', () => {
    expect(roundedDistanceKm(DUOMO, DUOMO)).toBe(0.5);
  });
});

describe('formatDistanceKm', () => {
  it('usa il separatore decimale della lingua', () => {
    expect(formatDistanceKm(1.5, 'it')).toBe('1,5');
    expect(formatDistanceKm(1.5, 'en')).toBe('1.5');
  });

  it('non scrive decimali inutili', () => {
    expect(formatDistanceKm(2, 'en')).toBe('2');
  });
});

describe('shownDistanceKm', () => {
  const LAS_PALMAS = { lat: 28.1235, lng: -15.4134 };
  const SESTO = { lat: 45.5342, lng: 9.2336 };

  it('senza posizione attiva o senza coordinate del locale non c’è distanza', () => {
    expect(shownDistanceKm(null, DUOMO)).toBeNull();
    expect(shownDistanceKm(DUOMO, null)).toBeNull();
  });

  it('entro 50 km dà la distanza arrotondata ai 500 m', () => {
    expect(shownDistanceKm(DUOMO, NAVIGLI)).toBe(1.5);
  });

  it('a 50 km o poco meno la mostra, oltre no', () => {
    expect(MAX_SHOWN_DISTANCE_KM).toBe(50);
    const near = { lat: DUOMO.lat + 0.44, lng: DUOMO.lng };
    expect(shownDistanceKm(DUOMO, near)).not.toBeNull();
    const far = { lat: DUOMO.lat + 0.46, lng: DUOMO.lng };
    expect(shownDistanceKm(DUOMO, far)).toBeNull();
  });

  it('se la mappa è su un’altra città (migliaia di km) non c’è distanza', () => {
    expect(shownDistanceKm(LAS_PALMAS, DUOMO)).toBeNull();
    expect(shownDistanceKm(DUOMO, SESTO)).not.toBeNull();
  });
});
