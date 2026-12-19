import { routeForNotification } from './deepLink';

describe('routeForNotification', () => {
  it.each([
    ['rightplace://night/abc-123/chat', '/night/abc-123/chat'],
    ['rightplace://post/new', '/post/new'],
    ['rightplace://post/9f1c-22ab', '/post/9f1c-22ab'],
    ['rightplace://feed', '/feed'],
    ['rightplace://creator', '/creator'],
    ['rightplace://friends/requests', '/friends/people'],
    ['rightplace://u/volpe.viola', '/u/volpe.viola'],
    ['rightplace://u/luca_97', '/u/luca_97'],
    ['rightplace://chat', '/chat'],
    ['rightplace://map', '/map'],
    ['rightplace://support/feedback', '/support/feedback'],
    ['rightplace://dm/9f1c-22ab', '/dm/9f1c-22ab'],
    ['rightplace://venue/2b7e-11aa', '/venue/2b7e-11aa'],
  ])('%s apre %s', (url, route) => {
    expect(routeForNotification(url)).toBe(route);
  });

  it('il like o la risposta a un commento aprono il post con il commento evidenziato', () => {
    expect(routeForNotification('rightplace://post/p1?comment=c1')).toBe(
      '/post/p1?comments=1&comment=c1',
    );
  });

  it('un commento malformato nel link apre solo il post', () => {
    expect(routeForNotification('rightplace://post/p1?comment=../x')).toBe('/post/p1');
    expect(routeForNotification('rightplace://post/p1?altro=1')).toBe('/post/p1');
  });

  it('un URL sconosciuto o malformato apre la mappa', () => {
    expect(routeForNotification('rightplace://boh/boh')).toBe('/map');
    expect(routeForNotification('https://example.com/feed')).toBe('/map');
    expect(routeForNotification('rightplace://night/../chat')).toBe('/map');
    expect(routeForNotification('rightplace://u/NON VALIDO')).toBe('/map');
    expect(routeForNotification('rightplace://post/../x')).toBe('/map');
    expect(routeForNotification('rightplace://post/a/b')).toBe('/map');
    expect(routeForNotification('rightplace://dm/../x')).toBe('/map');
    expect(routeForNotification('rightplace://dm/a/b')).toBe('/map');
    expect(routeForNotification('')).toBe('/map');
    expect(routeForNotification(null)).toBe('/map');
    expect(routeForNotification(undefined)).toBe('/map');
  });
});
