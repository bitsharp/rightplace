import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RpcError } from '@/lib/rpcError';
import { fakeSupabase } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { BIO_MAX_LENGTH } from '../domain/bio';
import { BioEditor } from './BioEditor';

const renderEditor = (initial: string | null = null) =>
  render(<BioEditor initial={initial} />, { wrapper: createQueryWrapper().Wrapper });

const field = () => screen.getByLabelText('profile:bio.label');
const save = () => screen.getByRole('button', { name: 'profile:bio.save' });

describe('BioEditor', () => {
  it('parte dalla descrizione attuale con il contatore', async () => {
    await renderEditor('Sabato al rooftop');
    expect(field().props.value).toBe('Sabato al rooftop');
    expect(
      screen.getByText(`profile:bio.counter({"count":17,"max":${BIO_MAX_LENGTH}})`),
    ).toBeOnTheScreen();
  });

  it('il contatore segue quello che si scrive', async () => {
    await renderEditor();
    await fireEvent.changeText(field(), 'ciao 🎉');
    expect(
      screen.getByText(`profile:bio.counter({"count":6,"max":${BIO_MAX_LENGTH}})`),
    ).toBeOnTheScreen();
  });

  it('salva la descrizione con la RPC e lo dice', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: 'Ciao', error: null });
    await renderEditor();
    await fireEvent.changeText(field(), '  Ciao  ');
    await fireEvent.press(save());
    expect(await screen.findByText('profile:bio.saved')).toBeOnTheScreen();
    expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_my_bio', { p_bio: 'Ciao' });
  });

  it('svuotando il campo si cancella la descrizione (null al server)', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({ data: null, error: null });
    await renderEditor('Vecchia');
    await fireEvent.changeText(field(), '   ');
    await fireEvent.press(save());
    await waitFor(() =>
      expect(fakeSupabase.rpc).toHaveBeenCalledWith('set_my_bio', { p_bio: null }),
    );
  });

  it('oltre 150 caratteri avvisa e non invia nulla', async () => {
    await renderEditor();
    await fireEvent.changeText(field(), 'x'.repeat(BIO_MAX_LENGTH + 1));
    expect(screen.getByText(/^profile:bio\.tooLong/)).toBeOnTheScreen();
    await fireEvent.press(save());
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('set_my_bio', expect.anything());
  });

  it('oltre 4 righe avvisa e non invia nulla', async () => {
    await renderEditor();
    await fireEvent.changeText(field(), 'a\nb\nc\nd\ne');
    expect(screen.getByText(/^profile:bio\.tooManyLines/)).toBeOnTheScreen();
    await fireEvent.press(save());
    expect(fakeSupabase.rpc).not.toHaveBeenCalledWith('set_my_bio', expect.anything());
  });

  it('se il server la rifiuta (INVALID_BIO) mostra l’errore gestito', async () => {
    fakeSupabase.rpc.mockResolvedValueOnce({
      data: null,
      error: { code: 'P0001', message: 'INVALID_BIO' },
    });
    await renderEditor();
    await fireEvent.changeText(field(), 'ciao');
    await fireEvent.press(save());
    expect(await screen.findByText('errors:rpc.INVALID_BIO')).toBeOnTheScreen();
    expect(new RpcError('INVALID_BIO').code).toBe('INVALID_BIO');
  });
});
