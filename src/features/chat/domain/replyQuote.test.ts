import { parseReplyQuote, quoteOfTarget, replyTargetOf, SNIPPET_LENGTH } from './replyQuote';

describe('parseReplyQuote', () => {
  it('legge la citazione di un messaggio visibile', () => {
    expect(
      parseReplyQuote({ id: 'm1', author_handle: 'volpe.viola', kind: 'text', snippet: 'ciao' }),
    ).toEqual({
      available: true,
      id: 'm1',
      authorHandle: 'volpe.viola',
      kind: 'text',
      snippet: 'ciao',
    });
  });

  it('una foto citata non ha testo', () => {
    expect(
      parseReplyQuote({ id: 'm1', author_handle: 'volpe.viola', kind: 'photo', snippet: null }),
    ).toMatchObject({ available: true, kind: 'photo', snippet: null });
  });

  it('un messaggio non visibile o scaduto è "non disponibile", con o senza id', () => {
    expect(parseReplyQuote({ id: 'm1', unavailable: true })).toEqual({
      available: false,
      id: 'm1',
    });
    expect(parseReplyQuote({ unavailable: true })).toEqual({ available: false, id: null });
  });

  it('senza citazione (null, assente o forma inattesa) non c’è nulla da mostrare', () => {
    expect(parseReplyQuote(null)).toBeNull();
    expect(parseReplyQuote(undefined)).toBeNull();
    expect(parseReplyQuote({ qualcosa: 1 })).toBeNull();
  });
});

describe('replyTargetOf', () => {
  it('prende handle e le prime 80 lettere del testo', () => {
    const target = replyTargetOf({
      id: 'm1',
      handle: 'volpe.viola',
      kind: 'text',
      text: 'x'.repeat(200),
    });
    expect(target).toEqual({
      id: 'm1',
      handle: 'volpe.viola',
      kind: 'text',
      snippet: 'x'.repeat(SNIPPET_LENGTH),
    });
  });

  it('per una foto lo snippet è null', () => {
    expect(replyTargetOf({ id: 'm1', handle: 'a', kind: 'photo', text: null }).snippet).toBeNull();
  });
});

describe('quoteOfTarget', () => {
  it('la risposta appena scritta mostra subito la stessa citazione che darà il server', () => {
    expect(
      quoteOfTarget({ id: 'm1', handle: 'volpe.viola', kind: 'text', snippet: 'ciao' }),
    ).toEqual({
      available: true,
      id: 'm1',
      authorHandle: 'volpe.viola',
      kind: 'text',
      snippet: 'ciao',
    });
  });
});
