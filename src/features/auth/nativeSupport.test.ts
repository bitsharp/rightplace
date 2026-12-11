import { requireOptionalNativeModule } from 'expo';

import { hasNativeModule } from './nativeSupport';

jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  requireOptionalNativeModule: jest.fn(),
}));

describe('hasNativeModule', () => {
  it('è vero quando la build contiene il modulo nativo', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValueOnce({});
    expect(hasNativeModule('ExpoWebBrowser')).toBe(true);
    expect(requireOptionalNativeModule).toHaveBeenCalledWith('ExpoWebBrowser');
  });

  it('è falso sulle build vecchie che non hanno il modulo (nessun crash con eas update)', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValueOnce(null);
    expect(hasNativeModule('ExpoAppleAuthentication')).toBe(false);
  });
});
