import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// A mounted screen is in front: only an explicit 'background' at mount means otherwise (the state can be
// unknown for a moment at cold start).
export function useAppIsActive(): boolean {
  const [active, setActive] = useState(AppState.currentState !== 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  return active;
}
