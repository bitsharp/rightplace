import { commentMentionSuggestions } from './commentMentions';

const followers = [{ handle: 'lince.rosso' }, { handle: '@lupo.nero' }, { handle: 'gatto.blu' }];

describe('commentMentionSuggestions', () => {
  it('suggerisce chi mi segue che inizia con quello scritto dopo @, senza la @ doppia', () => {
    expect(commentMentionSuggestions('ciao @l', 7, followers)).toEqual([
      'lince.rosso',
      'lupo.nero',
    ]);
  });

  it('con solo @ suggerisce tutti i follower', () => {
    expect(commentMentionSuggestions('@', 1, followers)).toHaveLength(3);
  });

  it('senza @ prima del cursore non suggerisce nessuno', () => {
    expect(commentMentionSuggestions('ciao l', 6, followers)).toEqual([]);
  });

  it('una @ dentro una parola (email) non è un tag', () => {
    expect(commentMentionSuggestions('a@l', 3, followers)).toEqual([]);
  });

  it('chi è già taggato per intero non viene riproposto dopo lo spazio', () => {
    expect(commentMentionSuggestions('@lince.rosso ', 13, followers)).toEqual([]);
  });
});
