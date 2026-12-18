import { applyLike, postLikeLine } from './likes';
import type { FeedPost } from './types';

const post = (overrides: Partial<FeedPost> = {}): FeedPost => ({
  id: 'p1',
  authorId: 'u1',
  authorHandle: 'volpe.viola',
  venueName: 'Arena Club',
  nightDate: '2026-11-08',
  caption: null,
  hasPhoto: false,
  visibleFrom: '2026-11-09T05:00:00Z',
  expiresAt: '2026-11-16T05:00:00Z',
  likeCount: 2,
  commentCount: 0,
  likedByMe: false,
  isMine: false,
  ...overrides,
});

describe('applyLike', () => {
  it('mettere il like aggiunge uno al contatore', () => {
    expect(applyLike(post(), true)).toMatchObject({ likeCount: 3, likedByMe: true });
  });

  it('toglierlo ne sottrae uno', () => {
    expect(applyLike(post({ likedByMe: true }), false)).toMatchObject({
      likeCount: 1,
      likedByMe: false,
    });
  });

  it('è idempotente: ripetere lo stesso stato non cambia il contatore', () => {
    const liked = post({ likedByMe: true });
    expect(applyLike(liked, true)).toBe(liked);
  });

  it('il contatore non scende mai sotto zero', () => {
    expect(applyLike(post({ likedByMe: true, likeCount: 0 }), false).likeCount).toBe(0);
  });
});

describe('postLikeLine (riga "Piace a…" come Instagram)', () => {
  const top = { userId: 'u9', handle: 'gatto.blu' };

  it('nessun like: nessuna riga', () => {
    expect(postLikeLine(post({ likeCount: 0, topLiker: top }))).toBeNull();
  });

  it('un solo like di un altro: "Piace a @x"', () => {
    expect(postLikeLine(post({ likeCount: 1, topLiker: top }))).toEqual({
      key: 'likeLine.one',
      params: { handle: '@gatto.blu' },
    });
  });

  it('più like: "Piace a @x e altri N" con N senza contare @x', () => {
    expect(postLikeLine(post({ likeCount: 5, topLiker: top }))).toEqual({
      key: 'likeLine.many',
      params: { handle: '@gatto.blu', count: 4 },
    });
  });

  it('il like è solo mio: "Piace a te"', () => {
    expect(postLikeLine(post({ likeCount: 1, likedByMe: true, topLiker: null }))).toEqual({
      key: 'likeLine.you',
      params: {},
    });
  });

  it('senza un nome da mostrare (es. bloccati) resta il conteggio', () => {
    expect(postLikeLine(post({ likeCount: 3, topLiker: null }))).toEqual({
      key: 'likeLine.count',
      params: { count: 3 },
    });
  });
});
