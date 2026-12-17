import { requireOptionalNativeModule } from 'expo';

// Perché: i moduli nativi arrivano solo con una nuova build. Con `eas update` su una build vecchia
// importare expo-web-browser lancerebbe: qui si controlla prima, e i bottoni social restano nascosti.
export function hasNativeModule(
  name: 'ExpoWebBrowser' | 'ExpoAppleAuthentication' | 'ExpoVideo',
): boolean {
  return requireOptionalNativeModule(name) !== null;
}
