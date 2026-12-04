import type { ChatMessage } from './messages';
import { applyMessageLike, messageLikeLine } from './messageLikes';

const base: ChatMessage = {
  id: 'm1',
  userId: 'u1',
  handle: 'volpe.viola',
  kind: 'text',
  text: 'ciao',
  createdAt: '2026-12-04T22:00:00Z',
  isMine: false,
  likeCount: 1,
  likedByMe: false,
  topLiker: null,
};

describe('applyMessageLike', () => {
  it('il like aggiunge uno e segna il cuore', () => {
    expect(applyMessageLike(base, true)).toMatchObject({ likeCount: 2, likedByMe: true });
  });

  it('togliere il like toglie uno, mai sotto zero', () => {
    expect(applyMessageLike({ ...base, likedByMe: true }, false)).toMatchObject({
      likeCount: 0,
      likedByMe: false,
    });
    expect(applyMessageLike({ ...base, likedByMe: true, likeCount: 0 }, false).likeCount).toBe(0);
  });

  it('un messaggio senza i campi dei like (server vecchio o appena inviato) parte da zero', () => {
    const bare: ChatMessage = { ...base, likeCount: undefined, likedByMe: undefined };
    expect(applyMessageLike(bare, true)).toMatchObject({ likeCount: 1, likedByMe: true });
  });

  it('ripetere lo stesso stato non cambia nulla', () => {
    expect(applyMessageLike(base, false)).toBe(base);
  });
});

describe('messageLikeLine', () => {
  it('senza like non c’è riga', () => {
    expect(messageLikeLine(0)).toBeNull();
    expect(messageLikeLine(undefined)).toBeNull();
  });

  it('con like è una frase con il numero (il plurale lo sceglie i18n)', () => {
    expect(messageLikeLine(4)).toEqual({ key: 'likes', params: { count: 4 } });
  });
});
