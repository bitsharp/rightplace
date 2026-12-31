import { useTranslation } from 'react-i18next';

import type { SpotHours } from './domain/spotHours';

// "21:00–02:00", "dalle 21:00" or "fino alle 02:00": the city's wall clock, as the author chose it.
export function useSpotHoursLabel() {
  const { t } = useTranslation('spots');
  return (hours: SpotHours | undefined): string | null => {
    if (!hours) return null;
    const { startsAt: start, endsAt: end } = hours;
    if (start && end) return t('hours.range', { start, end });
    if (start) return t('hours.from', { start });
    return end ? t('hours.until', { end }) : null;
  };
}
