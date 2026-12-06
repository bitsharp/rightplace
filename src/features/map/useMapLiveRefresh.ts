import { useQueryClient } from '@tanstack/react-query';
import { useIsFocused } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';

import { CITY_MAP_ROOT_KEY } from './hooks';

export const MAP_PING_DEBOUNCE_MS = 1500;

function useAppIsActive(): boolean {
  // A mounted, focused map is in front: only an explicit 'background' at mount means otherwise (the state can be
  // unknown for a moment at cold start).
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  return active;
}

// A friend declaring writes a content-free row in map_pings for me (it only means "reload"; who and where still come
// from get_city_map, which applies the follow and k-anonymity rules). Listening only while the map is in front and the
// app is in the foreground: otherwise the 60 s poll and the reload on return already cover it. If the table is not
// there yet or Realtime is down the subscription just logs and the poll stays the only refresh.
export function useMapLiveRefresh(userId: string | null): void {
  const queryClient = useQueryClient();
  const focused = useIsFocused();
  const appActive = useAppIsActive();
  const listening = userId !== null && focused && appActive;

  useEffect(() => {
    if (!listening) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const channel = supabase
      .channel(`map-pings:${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'map_pings', filter: `user_id=eq.${userId}` },
        () => {
          clearTimeout(timer);
          timer = setTimeout(
            () => void queryClient.invalidateQueries({ queryKey: CITY_MAP_ROOT_KEY }),
            MAP_PING_DEBOUNCE_MS,
          );
        },
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('Aggiornamento live della mappa non disponibile', status);
        }
      });
    return () => {
      clearTimeout(timer);
      void supabase.removeChannel(channel);
    };
  }, [listening, userId, queryClient]);
}
