import { profileStory } from './profileStory';
import { storyKey } from './stories';

const entries = [{ userId: 'u2', handle: 'volpe.blu', latestPostAt: '2026-12-17T01:00:00Z' }];

describe('profileStory (anello sulla foto profilo, come IG)', () => {
  it('nessuna storia per chi non ne ha (o non posso vederla): null', () => {
    expect(
      profileStory({ userId: 'u3', me: 'u1', entries, myMoment: null, seenKeys: [] }),
    ).toBeNull();
  });

  it('un amico con una storia non vista', () => {
    expect(profileStory({ userId: 'u2', me: 'u1', entries, myMoment: null, seenKeys: [] })).toEqual(
      { seen: false },
    );
  });

  it('un amico con la storia già vista', () => {
    const seenKeys = [storyKey('u2', '2026-12-17T01:00:00Z')];
    expect(profileStory({ userId: 'u2', me: 'u1', entries, myMoment: null, seenKeys })).toEqual({
      seen: true,
    });
  });

  it('la mia storia usa il momento dei miei post, non l’elenco degli amici', () => {
    const myMoment = '2026-12-17T02:00:00Z#2';
    expect(profileStory({ userId: 'u1', me: 'u1', entries, myMoment, seenKeys: [] })).toEqual({
      seen: false,
    });
    expect(
      profileStory({
        userId: 'u1',
        me: 'u1',
        entries,
        myMoment,
        seenKeys: [storyKey('u1', myMoment)],
      }),
    ).toEqual({ seen: true });
  });

  it('senza miei post delle ultime 24 ore non c’è la mia storia', () => {
    expect(
      profileStory({ userId: 'u1', me: 'u1', entries, myMoment: null, seenKeys: [] }),
    ).toBeNull();
  });
});
