import { fireEvent, render, screen } from '@testing-library/react-native';

import { ReplyQuoteView } from './ReplyQuote';

describe('ReplyQuoteView', () => {
  it('mostra @autore e l’inizio del testo citato', async () => {
    await render(
      <ReplyQuoteView
        quote={{
          available: true,
          id: 'm1',
          authorHandle: 'volpe.viola',
          kind: 'text',
          snippet: 'ciao',
        }}
      />,
    );
    expect(screen.getByText('@volpe.viola')).toBeOnTheScreen();
    expect(screen.getByText('ciao')).toBeOnTheScreen();
  });

  it('una foto citata si legge come Foto', async () => {
    await render(
      <ReplyQuoteView
        quote={{
          available: true,
          id: 'm1',
          authorHandle: 'volpe.viola',
          kind: 'photo',
          snippet: null,
        }}
      />,
    );
    expect(screen.getByText('ui:reply.photo')).toBeOnTheScreen();
  });

  it('un messaggio non più disponibile non rivela nulla e non è toccabile', async () => {
    const onOpen = jest.fn();
    await render(<ReplyQuoteView quote={{ available: false, id: 'm1' }} onOpen={onOpen} />);
    expect(screen.getByText('ui:reply.unavailable')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('toccando la citazione si va al messaggio originale', async () => {
    const onOpen = jest.fn();
    await render(
      <ReplyQuoteView
        quote={{
          available: true,
          id: 'm1',
          authorHandle: 'volpe.viola',
          kind: 'text',
          snippet: 'ciao',
        }}
        onOpen={onOpen}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'ui:reply.openQuote' }));
    expect(onOpen).toHaveBeenCalledWith('m1');
  });
});
