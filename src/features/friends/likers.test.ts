import { parseLikers } from './likers';

const row = (extra: Record<string, unknown> = {}) => ({
  user_id: 'u1',
  handle: 'gatto.blu',
  liked_at: '2026-12-18T20:00:00Z',
  age_band: '25-34',
  gender: 'male',
  is_creator: false,
  follow_state: 'pending',
  follows_me: true,
  is_me: false,
  ...extra,
});

describe('parseLikers', () => {
  it('converte chi ha messo like con identità pubblica e il mio stato di follow', () => {
    expect(parseLikers([row()], 'liked_at')).toEqual([
      {
        userId: 'u1',
        handle: 'gatto.blu',
        likedAt: '2026-12-18T20:00:00Z',
        ageBand: '25-34',
        gender: 'male',
        isCreator: false,
        followState: 'pending',
        followsMe: true,
        isMe: false,
      },
    ]);
  });

  it('legge la data dalla colonna indicata (la chat usa created_at)', () => {
    const { liked_at: likedAt, ...rest } = row();
    expect(parseLikers([{ ...rest, created_at: likedAt }], 'created_at')[0]?.likedAt).toBe(likedAt);
  });

  it('con un server senza le nuove colonne non si rompe: nessun tasto Segui', () => {
    const [liker] = parseLikers(
      [{ user_id: 'u1', handle: 'gatto.blu', liked_at: '2026-12-18T20:00:00Z' }],
      'liked_at',
    );
    expect(liker).toMatchObject({ ageBand: null, gender: null, followState: null, isMe: false });
  });
});
