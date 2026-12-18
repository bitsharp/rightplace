import { MAX_TAGS, toggleTag } from './tags';

describe('toggleTag', () => {
  it('aggiunge una persona non ancora taggata', () => {
    expect(toggleTag(['a'], 'b')).toEqual(['a', 'b']);
  });

  it('toglie una persona già taggata', () => {
    expect(toggleTag(['a', 'b'], 'a')).toEqual(['b']);
  });

  it(`non supera ${MAX_TAGS} persone (lo stesso limite del server)`, () => {
    const full = Array.from({ length: MAX_TAGS }, (_, i) => `u${i}`);
    expect(toggleTag(full, 'altro')).toEqual(full);
  });
});
