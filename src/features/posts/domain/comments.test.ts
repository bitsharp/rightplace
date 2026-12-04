import { groupThreads, replyPrefill, replyTargetOf } from './comments';
import type { PostComment } from './types';

const comment = (id: string, overrides: Partial<PostComment> = {}): PostComment => ({
  id,
  parentId: null,
  userId: `u-${id}`,
  handle: 'gatto.blu',
  text: id,
  createdAt: '2026-12-04T10:00:00Z',
  isMine: false,
  canDelete: false,
  likeCount: 0,
  likedByMe: false,
  replyCount: 0,
  topLiker: null,
  ...overrides,
});

describe('groupThreads', () => {
  it('mette le risposte sotto il loro commento principale, dalla più vecchia', () => {
    const flat = [
      comment('c1'),
      comment('c2'),
      comment('r1', { parentId: 'c1' }),
      comment('r2', { parentId: 'c1' }),
      comment('r3', { parentId: 'c2' }),
    ];
    const threads = groupThreads(flat);
    expect(threads.map((thread) => thread.comment.id)).toEqual(['c1', 'c2']);
    expect(threads[0]?.replies.map((reply) => reply.id)).toEqual(['r1', 'r2']);
    expect(threads[1]?.replies.map((reply) => reply.id)).toEqual(['r3']);
  });

  it('un commento senza risposte ha un elenco vuoto', () => {
    expect(groupThreads([comment('c1')])[0]?.replies).toEqual([]);
  });

  it('scarta una risposta il cui commento principale non è nell’elenco', () => {
    expect(groupThreads([comment('r1', { parentId: 'sparito' })])).toEqual([]);
  });
});

describe('replyTargetOf', () => {
  it('rispondere a un commento principale lo prende come genitore', () => {
    expect(replyTargetOf(comment('c1', { handle: 'orso.verde' }))).toEqual({
      parentId: 'c1',
      handle: 'orso.verde',
    });
  });

  it('rispondere a una risposta la attacca al commento principale ma cita chi ha scritto la risposta', () => {
    expect(replyTargetOf(comment('r1', { parentId: 'c1', handle: 'volpe.viola' }))).toEqual({
      parentId: 'c1',
      handle: 'volpe.viola',
    });
  });
});

describe('replyPrefill', () => {
  it('precompila @handle seguito da uno spazio', () => {
    expect(replyPrefill('volpe.viola')).toBe('@volpe.viola ');
  });
});
