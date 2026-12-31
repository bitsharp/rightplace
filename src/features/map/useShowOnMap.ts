import { useNavigationContainerRef, useRouter } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { useCallback } from 'react';

type Stack = { key?: string; index?: number; routes: readonly { state?: Stack }[] };

// The stacks that hold pages above the tabs: expo-router 58.1 opens a pushed page in the root stack or in the app's
// own one inside it, depending on what was opened before.
function stacksWithPages(root: Stack | undefined): string[] {
  const inner = root?.routes[0]?.state;
  return [root, inner].flatMap((stack) => (stack?.key && stack.index ? [stack.key] : []));
}

// "Vedi sulla mappa": back to the map already open, on that venue. Every page above it (search, venue) is closed:
// dismissTo('/map') and dismissAll() only look at one stack and would leave a second copy of the tabs on top.
export function useShowOnMap(): (venueId: string) => void {
  const router = useRouter();
  const navigation = useNavigationContainerRef();
  return useCallback(
    (venueId: string) => {
      const root = navigation.getRootState() as Stack | undefined;
      for (const target of stacksWithPages(root))
        navigation.dispatch({ ...StackActions.popToTop(), target });
      router.navigate({ pathname: '/map', params: { venue: venueId } });
    },
    [router, navigation],
  );
}
