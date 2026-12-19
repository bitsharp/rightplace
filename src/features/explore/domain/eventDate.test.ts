import { formatEventDate } from './eventDate';

describe('formatEventDate', () => {
  it("giorno, data e ora nella lingua dell'utente e nel fuso della città", () => {
    expect(formatEventDate('2026-12-19T22:00:00Z', 'it', 'Europe/Rome')).toBe('sab 19 dic, 23:00');
    expect(formatEventDate('2026-12-19T22:00:00Z', 'en', 'Atlantic/Canary')).toBe(
      'Sat, Dec 19, 22:00',
    );
  });
});
