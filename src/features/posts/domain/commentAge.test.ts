import { describeCommentAge } from './commentAge';

const NOW = new Date('2026-12-04T12:00:00Z');

describe('describeCommentAge', () => {
  it.each([
    ['2026-12-04T11:59:40Z', 'comments.age.now', {}],
    ['2026-12-04T11:55:00Z', 'comments.age.minutes', { count: 5 }],
    ['2026-12-03T23:00:00Z', 'comments.age.hours', { count: 13 }],
    ['2026-12-01T12:00:00Z', 'comments.age.days', { count: 3 }],
    ['2026-11-19T12:00:00Z', 'comments.age.weeks', { count: 2 }],
  ])('%s → %s', (iso, key, params) => {
    expect(describeCommentAge(iso, NOW)).toEqual({ key, params });
  });

  it('accetta i microsecondi di Postgres', () => {
    expect(describeCommentAge('2026-12-04T10:59:59.123456+00:00', NOW)).toEqual({
      key: 'comments.age.hours',
      params: { count: 1 },
    });
  });

  it('un orologio indietro non dà tempi negativi', () => {
    expect(describeCommentAge('2026-12-04T12:05:00Z', NOW).key).toBe('comments.age.now');
  });
});
