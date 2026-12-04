import { enlargeBy } from './enlargeBy';

describe('enlargeBy', () => {
  it('dove il tocco ha già un’azione, la foto si ingrandisce con la pressione lunga e il tocco resta quello', () => {
    const action = jest.fn();
    expect(enlargeBy(action)).toEqual({ enlarge: 'longPress', onPress: action });
  });

  it('dove il tocco non fa nulla, la foto si ingrandisce col tocco', () => {
    expect(enlargeBy(undefined)).toEqual({ enlarge: 'tap' });
  });
});
