import {
  addEnd,
  addStart,
  clockOf,
  hoursOf,
  nightMinute,
  NO_HOURS,
  parseSpotHours,
  removeEnd,
  removeStart,
  shiftEnd,
  shiftStart,
} from './spotHours';

const at = (hour: number, minute = 0) => new Date(2026, 11, 31, hour, minute);
const AFTERNOON = at(15);

describe('orari di una serata sulla mappa', () => {
  it('conta i minuti dalle 06:00, anche dopo mezzanotte', () => {
    expect(nightMinute(at(6))).toBe(0);
    expect(nightMinute(at(5, 59))).toBe(1439);
    expect(clockOf(nightMinute(at(1, 30)))).toBe('01:30');
  });

  it('propone le 21:00 come inizio e 3 ore dopo come fine', () => {
    const draft = addEnd(addStart(NO_HOURS, AFTERNOON), AFTERNOON);
    expect(hoursOf(draft)).toEqual({ startsAt: '21:00', endsAt: '00:00' });
  });

  it('dopo le 21:00 propone la mezz’ora successiva', () => {
    expect(hoursOf(addStart(NO_HOURS, at(22, 10))).startsAt).toBe('22:30');
  });

  it('a fine notte resta entro le 06:00', () => {
    const draft = addEnd(addStart(NO_HOURS, at(5, 45)), at(5, 45));
    expect(hoursOf(draft)).toEqual({ startsAt: '05:30', endsAt: '06:00' });
  });

  it('inizio e fine sono indipendenti e si possono togliere', () => {
    const both = addEnd(addStart(NO_HOURS, AFTERNOON), AFTERNOON);
    expect(hoursOf(removeStart(both))).toEqual({ startsAt: null, endsAt: '00:00' });
    expect(hoursOf(removeEnd(both))).toEqual({ startsAt: '21:00', endsAt: null });
    expect(hoursOf(addEnd(NO_HOURS, AFTERNOON))).toEqual({ startsAt: null, endsAt: '00:00' });
  });

  it('un inizio spostato oltre la fine porta con sé la fine', () => {
    const draft = shiftStart({ start: 900, end: 930 }, 30, AFTERNOON);
    expect(draft).toEqual({ start: 930, end: 960 });
  });

  it('un inizio aggiunto dopo la fine sposta la fine', () => {
    expect(addStart({ start: null, end: 600 }, AFTERNOON)).toEqual({ start: 900, end: 930 });
  });

  it('la fine non scende sotto l’inizio, né nel passato, né oltre le 06:00', () => {
    expect(shiftEnd({ start: 900, end: 930 }, -30, AFTERNOON).end).toBe(930);
    expect(
      hoursOf(shiftEnd({ start: null, end: nightMinute(at(23)) }, -30, at(22, 40))).endsAt,
    ).toBe('23:00');
    expect(shiftEnd({ start: null, end: 1440 }, 30, AFTERNOON).end).toBe(1440);
  });

  it('spostare un orario assente non fa nulla', () => {
    expect(shiftStart(NO_HOURS, 30, AFTERNOON)).toBe(NO_HOURS);
    expect(shiftEnd(NO_HOURS, 30, AFTERNOON)).toBe(NO_HOURS);
  });

  it('dal server: senza orari (o database non aggiornato) non c’è nulla da mostrare', () => {
    expect(parseSpotHours(undefined, undefined)).toBeUndefined();
    expect(parseSpotHours(null, null)).toBeUndefined();
    expect(parseSpotHours('21:00', null)).toEqual({ startsAt: '21:00', endsAt: null });
  });
});
