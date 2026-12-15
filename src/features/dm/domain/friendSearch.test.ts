import { matchFriends, type Messageable } from './friendSearch';

const p = (userId: string, handle: string): Messageable => ({ userId, handle });

describe('matchFriends', () => {
  const following = [p('u1', 'lince.rosso'), p('u2', 'volpe.viola')];
  const followers = [p('u2', 'volpe.viola'), p('u3', 'orso.verde')];

  it('cerca tra chi seguo e chi mi segue, senza doppioni', () => {
    expect(matchFriends(following, followers, 'o').map((f) => f.userId)).toEqual([
      'u1',
      'u3',
      'u2',
    ]);
  });

  it('ignora la @ iniziale e le maiuscole', () => {
    expect(matchFriends(following, followers, '@VOLPE').map((f) => f.userId)).toEqual(['u2']);
  });

  it('con il testo vuoto non restituisce nulla', () => {
    expect(matchFriends(following, followers, '  ')).toEqual([]);
  });

  it('ordina per handle', () => {
    expect(matchFriends(following, followers, '.').map((f) => f.handle)).toEqual([
      'lince.rosso',
      'orso.verde',
      'volpe.viola',
    ]);
  });
});
