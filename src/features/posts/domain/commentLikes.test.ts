import { applyCommentLike, likeLine } from './commentLikes';
import type { PostComment } from './types';

const base: PostComment = {
  id: 'c1',
  parentId: null,
  userId: 'u1',
  handle: 'gatto.blu',
  text: 'ciao',
  createdAt: '2026-12-04T10:00:00Z',
  isMine: false,
  canDelete: false,
  likeCount: 2,
  likedByMe: false,
  replyCount: 0,
  topLiker: null,
};

describe('applyCommentLike', () => {
  it('il like aggiunge uno e segna il cuore', () => {
    expect(applyCommentLike(base, true)).toMatchObject({ likeCount: 3, likedByMe: true });
  });

  it('togliere il like toglie uno, mai sotto zero', () => {
    expect(applyCommentLike({ ...base, likedByMe: true }, false)).toMatchObject({
      likeCount: 1,
      likedByMe: false,
    });
    expect(applyCommentLike({ ...base, likedByMe: true, likeCount: 0 }, false).likeCount).toBe(0);
  });

  it('ripetere lo stesso stato non cambia nulla', () => {
    expect(applyCommentLike(base, false)).toBe(base);
  });
});

describe('likeLine', () => {
  it('senza like non c’è riga', () => {
    expect(likeLine(0)).toBeNull();
  });

  it('con like è una frase con il numero (singolare e plurale li sceglie i18n)', () => {
    expect(likeLine(1)).toEqual({ key: 'comments.likes', params: { count: 1 } });
    expect(likeLine(12)).toEqual({ key: 'comments.likes', params: { count: 12 } });
  });
});
