import { parseEnv } from './env';

const validRaw = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://abcd.supabase.co',
  EXPO_PUBLIC_SUPABASE_ANON_KEY: 'anon-key',
};

describe('parseEnv', () => {
  it('restituisce la configurazione tipizzata quando le variabili sono valide', () => {
    expect(parseEnv(validRaw)).toEqual({
      supabaseUrl: 'https://abcd.supabase.co',
      supabaseAnonKey: 'anon-key',
      turnstileSiteKey: null,
      creatorEnabled: false,
      shareEnabled: false,
      vibeEventsEnabled: false,
    });
  });

  it.each([
    [undefined, false],
    ['', false],
    ['true', true],
    ['1', true],
    ['false', false],
    ['0', false],
  ])('legge il flag creator %p come %p', (raw, expected) => {
    expect(parseEnv({ ...validRaw, EXPO_PUBLIC_CREATOR_ENABLED: raw }).creatorEnabled).toBe(
      expected,
    );
  });

  it('rifiuta un valore non valido del flag creator', () => {
    expect(() => parseEnv({ ...validRaw, EXPO_PUBLIC_CREATOR_ENABLED: 'yes' })).toThrow(
      /EXPO_PUBLIC_CREATOR_ENABLED/,
    );
  });

  it.each([
    [undefined, false],
    ['', false],
    ['true', true],
    ['1', true],
    ['false', false],
    ['0', false],
  ])('legge il flag condivisione %p come %p', (raw, expected) => {
    expect(parseEnv({ ...validRaw, EXPO_PUBLIC_SHARE_ENABLED: raw }).shareEnabled).toBe(expected);
  });

  it('rifiuta un valore non valido del flag condivisione', () => {
    expect(() => parseEnv({ ...validRaw, EXPO_PUBLIC_SHARE_ENABLED: 'yes' })).toThrow(
      /EXPO_PUBLIC_SHARE_ENABLED/,
    );
  });

  it('legge la site key di Turnstile quando c’è', () => {
    expect(
      parseEnv({ ...validRaw, EXPO_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAA' }).turnstileSiteKey,
    ).toBe('0x4AAA');
  });

  it('tratta una site key vuota come assente', () => {
    expect(
      parseEnv({ ...validRaw, EXPO_PUBLIC_TURNSTILE_SITE_KEY: '' }).turnstileSiteKey,
    ).toBeNull();
  });

  it('rifiuta un URL Supabase non valido', () => {
    expect(() => parseEnv({ ...validRaw, EXPO_PUBLIC_SUPABASE_URL: 'non-un-url' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
  });

  it('rifiuta un URL Supabase non https', () => {
    expect(() =>
      parseEnv({ ...validRaw, EXPO_PUBLIC_SUPABASE_URL: 'http://abcd.supabase.co' }),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('rifiuta una anon key mancante o vuota', () => {
    expect(() => parseEnv({ ...validRaw, EXPO_PUBLIC_SUPABASE_ANON_KEY: '' })).toThrow(
      /EXPO_PUBLIC_SUPABASE_ANON_KEY/,
    );
    expect(() => parseEnv({ EXPO_PUBLIC_SUPABASE_URL: validRaw.EXPO_PUBLIC_SUPABASE_URL })).toThrow(
      /EXPO_PUBLIC_SUPABASE_ANON_KEY/,
    );
  });

  it('elenca tutte le variabili non valide in un solo errore', () => {
    expect(() => parseEnv({})).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL[\s\S]*EXPO_PUBLIC_SUPABASE_ANON_KEY/,
    );
  });

  it.each([
    [undefined, false],
    ['', false],
    ['true', true],
    ['1', true],
    ['false', false],
  ])('legge il flag Vibe Events %p come %p (spento di default)', (raw, expected) => {
    expect(parseEnv({ ...validRaw, EXPO_PUBLIC_VIBE_EVENTS_ENABLED: raw }).vibeEventsEnabled).toBe(
      expected,
    );
  });
});
