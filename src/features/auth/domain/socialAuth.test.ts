import { authCodeFromUrl } from './socialAuth';

describe('authCodeFromUrl', () => {
  it('legge il codice PKCE dal ritorno del provider', () => {
    expect(authCodeFromUrl('rightplace://auth/callback?code=abc123')).toBe('abc123');
  });

  it('funziona anche con l’URL di Expo Go e con altri parametri', () => {
    expect(authCodeFromUrl('exp://192.168.1.2:8081/--/auth/callback?x=1&code=zz')).toBe('zz');
  });

  it('restituisce null se il codice manca o è vuoto', () => {
    expect(authCodeFromUrl('rightplace://auth/callback')).toBeNull();
    expect(authCodeFromUrl('rightplace://auth/callback?code=')).toBeNull();
    expect(authCodeFromUrl('rightplace://auth/callback?error=access_denied')).toBeNull();
  });
});
