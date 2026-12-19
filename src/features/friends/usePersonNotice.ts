import { useEffect, useState } from 'react';

import type { PersonNotice } from './components/PersonSheet';

const NOTICE_MS = 4000;

// The short toast after an action on a person (blocked, reported): gone after a few seconds.
export function usePersonNotice() {
  const [notice, setNotice] = useState<PersonNotice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice] as const;
}
