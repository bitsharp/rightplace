import { parseTimestamp, type Phrase } from '@/features/usage/domain/format';

const MINUTE = 60;
const HOUR = 3600;
const DAY = 86_400;
const WEEK = 7 * DAY;

// "13 h", "3 g": the age under a comment as a translation key (no Intl.RelativeTimeFormat: Hermes lacks it).
export function describeCommentAge(iso: string, now: Date): Phrase {
  const at = parseTimestamp(iso);
  const seconds = at ? Math.max(0, Math.floor((now.getTime() - at.getTime()) / 1000)) : 0;
  if (seconds < MINUTE) return { key: 'comments.age.now', params: {} };
  if (seconds < HOUR) {
    return { key: 'comments.age.minutes', params: { count: Math.floor(seconds / MINUTE) } };
  }
  if (seconds < DAY) {
    return { key: 'comments.age.hours', params: { count: Math.floor(seconds / HOUR) } };
  }
  if (seconds < WEEK) {
    return { key: 'comments.age.days', params: { count: Math.floor(seconds / DAY) } };
  }
  return { key: 'comments.age.weeks', params: { count: Math.floor(seconds / WEEK) } };
}
