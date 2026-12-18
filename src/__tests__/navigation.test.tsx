import { fireEvent, screen } from '@testing-library/react-native';

import { renderApp } from '@/test/appFlows';

// Creator area on: these flows cover it; the flag-off behaviour is in creatorFlagOff.test.tsx.
process.env.EXPO_PUBLIC_CREATOR_ENABLED = 'true';

describe('guard di sessione', () => {
  it('senza account apre la registrazione', async () => {
    await renderApp('signedOut');
    expect(await screen.findByRole('header', { name: 'auth:signUp.title' })).toBeOnTheScreen();
  });

  it('senza account non si apre una tab', async () => {
    await renderApp('signedOut', '/map');
    expect(await screen.findByRole('header', { name: 'auth:signUp.title' })).toBeOnTheScreen();
  });

  it('con email da confermare porta alla verifica', async () => {
    await renderApp('unverified');
    expect(await screen.findByRole('header', { name: 'auth:verify.title' })).toBeOnTheScreen();
  });

  it('con profilo incompleto porta al profilo privato, anche se si prova ad aprire la mappa', async () => {
    await renderApp('needsProfile', '/map');
    expect(await screen.findByRole('header', { name: 'profile:setup.title' })).toBeOnTheScreen();
  });

  it('con il @tag non confermato porta allo step @tag, anche se si prova ad aprire la mappa', async () => {
    await renderApp('needsHandle', '/map');
    expect(await screen.findByRole('header', { name: 'profile:handle.title' })).toBeOnTheScreen();
    expect(screen.queryByTestId('map-box')).toBeNull();
  });

  it('con il @tag confermato lo step @tag non è raggiungibile', async () => {
    await renderApp('ready', '/handle');
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
  });

  it('con profilo completo apre la mappa', async () => {
    await renderApp('ready');
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
  });

  it('a profilo completo le schermate di accesso non sono più raggiungibili', async () => {
    await renderApp('ready', '/sign-in');
    expect(await screen.findByTestId('map-box')).toBeOnTheScreen();
  });
});

describe('tab bar e route', () => {
  it('mostra le 4 voci col "+" al centro e naviga tra le tab; la chat si apre dall’alto', async () => {
    await renderApp('ready', '/map');
    expect(await screen.findByRole('button', { name: 'common:tabs.post' })).toBeOnTheScreen();
    expect(screen.queryByRole('tab', { name: 'common:tabs.chat' })).toBeNull();
    for (const tab of ['map', 'friends', 'feed', 'profile']) {
      expect(await screen.findByRole('tab', { name: `common:tabs.${tab}` })).toBeOnTheScreen();
    }
    await fireEvent.press(screen.getByRole('tab', { name: 'common:tabs.friends' }));
    expect(await screen.findByLabelText('friends:searchLabel')).toBeOnTheScreen();
  });

  it('l’icona Chat in alto apre la schermata Chat', async () => {
    await renderApp('ready', '/map');
    await fireEvent.press(await screen.findByRole('button', { name: 'ui:topBar.chat' }));
    expect(await screen.findByRole('header', { name: 'chat:title' })).toBeOnTheScreen();
  });

  it.each([
    ['/venue/abc', 'venue:title'],
    ['/event/abc', 'venue:eventTitle'],
    ['/night/abc/chat', 'chat:nightTitle'],
    ['/post/new', 'post:title'],
    ['/creator', 'creator:title'],
    ['/creator/new-event', 'creator:newEvent'],
    ['/creator/billing', 'creator:billing'],
  ])('apre la route %s', async (url, titleKey) => {
    await renderApp('ready', url);
    expect(await screen.findByRole('header', { name: titleKey })).toBeOnTheScreen();
  });

  it.each(['/legal/privacy', '/legal/terms'])('apre %s anche senza account', async (url) => {
    await renderApp('signedOut', url);
    expect(
      await screen.findByRole('header', { name: `legal:${url.split('/')[2]}.title` }),
    ).toBeOnTheScreen();
  });

  it('apre la UI kit in sviluppo', async () => {
    await renderApp('signedOut', '/ui-kit');
    expect(await screen.findByRole('header', { name: 'dev:title' })).toBeOnTheScreen();
  });
});
