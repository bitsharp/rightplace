import { useQuery } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useRef } from 'react';

import {
  fetchBusiestTonight,
  fetchCityMap,
  fetchMyDeclaration,
  fetchRecommendedVenue,
  fetchStories,
  type MapSource,
} from './api';

export const CITY_MAP_REFETCH_MS = 60 * 1000;

// Prefix of every get_city_map query (general and friends, any city): what a live ping reloads.
export const CITY_MAP_ROOT_KEY = ['cityMap'] as const;
export const cityMapKey = (citySlug: string, source: MapSource) =>
  [...CITY_MAP_ROOT_KEY, citySlug, source] as const;
export const MY_DECLARATION_KEY = ['myDeclaration'] as const;

// Tonight's turnout moves all evening: poll while the screen is in front and reload when it
// comes back. Never persisted: yesterday's map must not be shown as today's.
export function useCityMap(citySlug: string, source: MapSource, enabled = true) {
  const focused = useIsFocused();
  const query = useQuery({
    queryKey: cityMapKey(citySlug, source),
    queryFn: () => fetchCityMap(citySlug, source),
    enabled,
    refetchInterval: focused ? CITY_MAP_REFETCH_MS : false,
    refetchOnWindowFocus: true,
    meta: { persist: false },
  });
  const { refetch } = query;
  const wasFocused = useRef(focused);
  useEffect(() => {
    if (focused && !wasFocused.current && enabled) void refetch();
    wasFocused.current = focused;
  }, [focused, enabled, refetch]);
  return query;
}

export function useMyDeclaration() {
  return useQuery({
    queryKey: MY_DECLARATION_KEY,
    queryFn: fetchMyDeclaration,
    meta: { persist: false },
  });
}

export function useStories() {
  return useQuery({ queryKey: ['stories'], queryFn: fetchStories, meta: { persist: false } });
}

export function useRecommendedVenue(citySlug: string) {
  return useQuery({
    queryKey: ['recommendedVenue', citySlug],
    queryFn: () => fetchRecommendedVenue(citySlug),
    meta: { persist: false },
  });
}

// Slower cadence than the map it sits under.
export function useBusiestTonight(citySlug: string) {
  return useQuery({
    queryKey: ['busiestTonight', citySlug],
    queryFn: () => fetchBusiestTonight(citySlug),
    refetchInterval: CITY_MAP_REFETCH_MS * 5,
    meta: { persist: false },
  });
}
