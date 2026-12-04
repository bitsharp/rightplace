import { fireEvent, render, screen } from '@testing-library/react-native';

import { ReplyBar } from './ReplyBar';

const target = { id: 'm1', handle: 'volpe.viola', kind: 'text' as const, snippet: 'a che ora?' };

describe('ReplyBar', () => {
  it('dice a chi si risponde e mostra l’inizio del messaggio', async () => {
    await render(<ReplyBar target={target} onCancel={jest.fn()} />);
    expect(screen.getByText('ui:reply.replyingTo({"handle":"@volpe.viola"})')).toBeOnTheScreen();
    expect(screen.getByText('a che ora?')).toBeOnTheScreen();
  });

  it('per una foto mostra l’etichetta Foto', async () => {
    await render(
      <ReplyBar target={{ ...target, kind: 'photo', snippet: null }} onCancel={jest.fn()} />,
    );
    expect(screen.getByText('ui:reply.photo')).toBeOnTheScreen();
  });

  it('la ✕ annulla la risposta', async () => {
    const onCancel = jest.fn();
    await render(<ReplyBar target={target} onCancel={onCancel} />);
    await fireEvent.press(screen.getByRole('button', { name: 'ui:reply.cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
