import { fireEvent, render, screen } from '@testing-library/react-native';

import { ChatComposer } from './ChatComposer';

const following = ['lince.rosso', 'lupo.nero', 'volpe.viola'];
const visible = ['lince.rosso', 'lupo.nero', 'volpe.viola', 'lontra.blu'];

async function setup(props: Partial<React.ComponentProps<typeof ChatComposer>> = {}) {
  const onSend = jest.fn();
  const onPhoto = jest.fn();
  const onFollow = jest.fn();
  await render(
    <ChatComposer
      followingHandles={following}
      mentionableHandles={visible}
      myHandle="gatto.blu"
      requestedHandles={[]}
      onSend={onSend}
      onPhoto={onPhoto}
      onFollow={onFollow}
      {...props}
    />,
  );
  return { onSend, onPhoto, onFollow, input: screen.getByLabelText('chat:composer.placeholder') };
}

describe('ChatComposer: risposta', () => {
  const target = { id: 'm1', handle: 'volpe.viola', kind: 'text' as const, snippet: 'a che ora?' };

  it('con una risposta in corso mostra la barra "Rispondi a @handle" sopra il campo', async () => {
    await setup({ replyingTo: target, onCancelReply: jest.fn() });
    expect(screen.getByText('ui:reply.replyingTo({"handle":"@volpe.viola"})')).toBeOnTheScreen();
    expect(screen.getByText('a che ora?')).toBeOnTheScreen();
  });

  it('la ✕ annulla la risposta', async () => {
    const onCancelReply = jest.fn();
    await setup({ replyingTo: target, onCancelReply });
    await fireEvent.press(screen.getByRole('button', { name: 'ui:reply.cancel' }));
    expect(onCancelReply).toHaveBeenCalledTimes(1);
  });

  it('senza risposta in corso la barra non c’è', async () => {
    await setup();
    expect(screen.queryByTestId('reply-bar')).toBeNull();
  });
});

describe('ChatComposer', () => {
  it('un autore visibile nella room ma che non seguo è taggabile e mostra il chip Segui', async () => {
    const { input } = await setup();
    await fireEvent.changeText(input, '@lon');
    expect(screen.getByText('@lontra.blu')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('@lontra.blu'));
    expect(screen.getByText('chat:composer.follow')).toBeOnTheScreen();
  });

  it('scrivendo @ propone gli handle taggabili, per prefisso', async () => {
    const { input } = await setup();
    await fireEvent.changeText(input, 'ciao @l');
    expect(screen.getByText('@lince.rosso')).toBeOnTheScreen();
    expect(screen.getByText('@lupo.nero')).toBeOnTheScreen();
    expect(screen.queryByText('@volpe.viola')).toBeNull();
    expect(screen.getByText('chat:composer.mentionHint')).toBeOnTheScreen();
  });

  it('scegliere un suggerimento completa il tag nel testo', async () => {
    const { input } = await setup();
    await fireEvent.changeText(input, 'ciao @lu');
    await fireEvent.press(screen.getByText('@lupo.nero'));
    expect(input.props.value).toBe('ciao @lupo.nero ');
    expect(screen.queryByText('chat:composer.mentionHint')).toBeNull();
  });

  it('un tag a qualcuno che non seguo mostra il chip Segui, e un tocco chiede il follow', async () => {
    const { input, onFollow } = await setup();
    await fireEvent.changeText(input, 'ehi @orso.verde vieni?');
    expect(screen.getByText('@orso.verde')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('chat:composer.follow'));
    expect(onFollow).toHaveBeenCalledWith('orso.verde');
  });

  it('un tag a chi seguo o a me stesso non mostra nessun chip', async () => {
    const { input } = await setup();
    await fireEvent.changeText(input, '@lince.rosso e @gatto.blu ');
    expect(screen.queryByText('chat:composer.follow')).toBeNull();
  });

  it('invia il testo senza spazi attorno e svuota il campo', async () => {
    const { input, onSend } = await setup();
    await fireEvent.changeText(input, '  ci vediamo alle 11  ');
    await fireEvent.press(screen.getByLabelText('chat:composer.send'));
    expect(onSend).toHaveBeenCalledWith('ci vediamo alle 11');
    expect(screen.getByLabelText('chat:composer.placeholder').props.value).toBe('');
  });

  it('non invia un testo vuoto', async () => {
    const { input, onSend } = await setup();
    await fireEvent.changeText(input, '   ');
    await fireEvent.press(screen.getByLabelText('chat:composer.send'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('il bottone foto apre la scelta della sorgente', async () => {
    const { onPhoto } = await setup();
    await fireEvent.press(screen.getByLabelText('chat:composer.photo'));
    expect(onPhoto).toHaveBeenCalledTimes(1);
  });
});

describe('ChatComposer: emoji rapide', () => {
  const EMOJI = (key: string) => `ui:quickEmoji.insert({"name":"ui:quickEmoji.names.${key}"})`;

  it('un tocco sull’emoji la inserisce al cursore', async () => {
    const { input } = await setup();
    await fireEvent.changeText(input, 'ciao mondo');
    await fireEvent(input, 'selectionChange', {
      nativeEvent: { selection: { start: 4, end: 4 } },
    });
    await fireEvent.press(screen.getByLabelText(EMOJI('fire')));
    expect(screen.getByLabelText('chat:composer.placeholder').props.value).toBe('ciao🔥 mondo');
  });

  it('senza cursore la inserisce in coda e il messaggio parte con l’emoji', async () => {
    const { input, onSend } = await setup();
    await fireEvent.changeText(input, 'bella');
    await fireEvent.press(screen.getByLabelText(EMOJI('heart')));
    await fireEvent.press(screen.getByLabelText('chat:composer.send'));
    expect(onSend).toHaveBeenCalledWith('bella❤️');
  });
});

describe('ChatComposer: video (Miro, dic 2026)', () => {
  it('il bottone video chiama onVideo', async () => {
    const onVideo = jest.fn();
    await setup({ onVideo });
    await fireEvent.press(screen.getByLabelText('chat:composer.video'));
    expect(onVideo).toHaveBeenCalledTimes(1);
  });

  it('senza onVideo il bottone non c’è', async () => {
    await setup();
    expect(screen.queryByLabelText('chat:composer.video')).toBeNull();
  });
});
