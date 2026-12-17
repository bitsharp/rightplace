import {
  HANDLE_CHANGES_PER_WINDOW,
  HANDLE_WINDOW_DAYS,
  formatHandle,
  isHandleShaped,
  nextHandleChangeAt,
  remainingHandleChanges,
  normalizeHandle,
  validateHandle,
} from './handle';

describe('formatHandle', () => {
  it('aggiunge la @ quando manca', () => {
    expect(formatHandle('lince.rosso')).toBe('@lince.rosso');
  });

  it('non la raddoppia quando c’è già', () => {
    expect(formatHandle('@lince.rosso')).toBe('@lince.rosso');
  });
});

describe('normalizeHandle', () => {
  it.each([
    ['  Luca_97 ', 'luca_97'],
    ['@Lince.Rosso', 'lince.rosso'],
    ['lu ca', 'luca'],
    ['@@luca', '@luca'],
  ])('"%s" diventa "%s"', (typed, expected) => {
    expect(normalizeHandle(typed)).toBe(expected);
  });
});

// The same cases as supabase/tests/26_custom_handle.sql (private.is_valid_handle).
describe('validateHandle', () => {
  it.each(['lince.rosso', 'lince.rosso42', 'luca_97', 'abc', 'a2345678901234567890'])(
    '"%s" è valido',
    (handle) => {
      expect(validateHandle(handle)).toEqual({ ok: true });
    },
  );

  it.each([
    ['ab', 'tooShort'],
    ['', 'tooShort'],
    ['a23456789012345678901', 'tooLong'],
    ['1luca', 'badStart'],
    ['_luca', 'badStart'],
    ['.luca', 'badStart'],
    ['luca.', 'badEnd'],
    ['luca_', 'badEnd'],
    ['lu..ca', 'doubleDot'],
    ['Luca', 'badChars'],
    ['lu ca', 'badChars'],
    ['luca-x', 'badChars'],
    ['lùca', 'badChars'],
  ])('"%s" è rifiutato con %s', (handle, error) => {
    expect(validateHandle(handle)).toEqual({ ok: false, error });
  });
});

describe('isHandleShaped', () => {
  it('accetta anche i vecchi handle generati più lunghi di 20 caratteri', () => {
    expect(isHandleShaped('fenicottero.argento999')).toBe(true);
  });

  it.each(['luca_97', 'lince.rosso'])('accetta "%s"', (handle) => {
    expect(isHandleShaped(handle)).toBe(true);
  });

  it.each(['NON VALIDO', 'a/b', '..', ''])('rifiuta "%s"', (handle) => {
    expect(isHandleShaped(handle)).toBe(false);
  });
});

describe('nextHandleChangeAt (massimo 5 cambi ogni 7 giorni)', () => {
  const now = new Date('2026-11-20T10:00:00Z');

  it('non c’è attesa se non l’hai mai cambiato', () => {
    expect(nextHandleChangeAt({ windowStartedAt: null, windowChanges: 0 }, now)).toBeNull();
  });

  it('non c’è attesa con meno di 5 cambi nella settimana, anche se l’ultimo è di adesso', () => {
    const state = { windowStartedAt: '2026-11-20T09:59:00Z', windowChanges: 4 };
    expect(nextHandleChangeAt(state, now)).toBeNull();
  });

  it('dopo 5 cambi indica quando finisce la settimana', () => {
    const state = { windowStartedAt: '2026-11-18T10:00:00Z', windowChanges: 5 };
    expect(nextHandleChangeAt(state, now)?.toISOString()).toBe('2026-11-25T10:00:00.000Z');
    expect(HANDLE_CHANGES_PER_WINDOW).toBe(5);
    expect(HANDLE_WINDOW_DAYS).toBe(7);
  });

  it('a settimana finita non c’è più attesa', () => {
    const state = { windowStartedAt: '2026-11-12T10:00:00Z', windowChanges: 5 };
    expect(nextHandleChangeAt(state, now)).toBeNull();
  });
});

describe('remainingHandleChanges', () => {
  const now = new Date('2026-11-20T10:00:00Z');

  it('5 se non l’hai mai cambiato', () => {
    expect(remainingHandleChanges({ windowStartedAt: null, windowChanges: 0 }, now)).toBe(5);
  });

  it('scala i cambi della settimana in corso', () => {
    const state = { windowStartedAt: '2026-11-19T10:00:00Z', windowChanges: 2 };
    expect(remainingHandleChanges(state, now)).toBe(3);
  });

  it('torna a 5 a settimana finita', () => {
    const state = { windowStartedAt: '2026-11-10T10:00:00Z', windowChanges: 5 };
    expect(remainingHandleChanges(state, now)).toBe(5);
  });
});
