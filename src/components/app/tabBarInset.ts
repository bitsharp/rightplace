import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { heights, spacing } from '@/theme/tokens';

// The tab bar floats: it sits `spacing.sm` above the home indicator and the content passes under it.
export const tabBarBottom = (safeBottom: number): number => safeBottom + spacing.sm;

// Space a tab screen must leave at the bottom so its last element is not covered: the bar, its distance from
// the bottom edge and a gap above it.
export const tabBarInset = (safeBottom: number): number =>
  tabBarBottom(safeBottom) + heights.tabBar + spacing.sm;

export function useTabBarInset(): number {
  return tabBarInset(useSafeAreaInsets().bottom);
}
