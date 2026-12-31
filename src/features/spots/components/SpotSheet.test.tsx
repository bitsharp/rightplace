import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import { SpotSheet } from './SpotSheet';

let mockCanCreateCitySpots = true;
jest.mock('@/features/auth/useSession', () => ({
  useSession: () => ({
    userId: 'user-1',
    profile: { canCreateCitySpots: mockCanCreateCitySpots },
  }),
}));
jest.mock('@/lib/photos/photos', () => ({
  pickPhoto: jest.fn(async () => ({
    status: 'picked',
    photo: { uri: 'file:///raw.jpg', width: 10, height: 10 },
  })),
  preparePhoto: jest.fn(async () => 'file:///clean.jpg'),
  uploadPhoto: jest.fn(async () => 'user-1/11111111-2222-4333-8444-555555555555.jpg'),
}));

const POINT = { lat: 45.46421234, lng: 9.19006789 };

async function renderSheet(point: typeof POINT | null = POINT, onClose = jest.fn()) {
  const { Wrapper } = createQueryWrapper();
  await render(<SpotSheet point={point} onClose={onClose} />, { wrapper: Wrapper });
  return onClose;
}

const typeName = (text: string) =>
  fireEvent.changeText(screen.getByLabelText('spots:sheet.nameLabel'), text);
const declareCalls = () =>
  fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'declare_at_spot');

describe('SpotSheet', () => {
  beforeEach(() =>
    setFakeRpc({
      declare_at_spot: [{ venue_id: 's1', declaration_id: 'd1' }],
      set_spot_banner: null,
    }),
  );

  it('è chiuso senza un punto scelto', async () => {
    await renderSheet(null);
    expect(screen.queryByText('spots:sheet.title')).toBeNull();
  });

  it('mostra titolo, campo nome, avviso di visibilità e i due bottoni', async () => {
    await renderSheet();
    expect(screen.getByText('spots:sheet.title')).toBeOnTheScreen();
    expect(screen.getByLabelText('spots:sheet.nameLabel')).toBeOnTheScreen();
    expect(screen.getByText('spots:sheet.visibilityFriends')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'spots:sheet.going' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'spots:sheet.maybe' })).toBeOnTheScreen();
  });

  it("un nome non valido mostra l'errore sul campo e non chiama il server", async () => {
    await renderSheet();
    await typeName('ab');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
    expect(await screen.findByText('spots:nameError.tooShort')).toBeOnTheScreen();
    expect(declareCalls()).toHaveLength(0);
  });

  it.each([
    ['@mario party', 'noMentions'],
    ['vai su www.sito', 'noLinks'],
    ['x'.repeat(41), 'tooLong'],
  ])('rifiuta "%s" con il messaggio %s', async (name, reason) => {
    await renderSheet();
    await typeName(name);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.maybe' }));
    expect(await screen.findByText(`spots:nameError.${reason}`)).toBeOnTheScreen();
    expect(declareCalls()).toHaveLength(0);
  });

  it("nome valido + SI: chiama declare_at_spot col punto, il nome e l'intento, poi chiude", async () => {
    const onClose = await renderSheet();
    await typeName('  Casa di Anna ');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    expect(declareCalls()[0]?.[1]).toEqual({
      p_lat: POINT.lat,
      p_lng: POINT.lng,
      p_name: 'Casa di Anna',
      p_intent: 'going',
      p_audience: 'friends',
    });
  });

  it('senza permesso la serata è solo per amici e la scelta "Tutta la città" non c’è (Miro, dic 2026)', async () => {
    mockCanCreateCitySpots = false;
    await renderSheet();
    expect(screen.queryByText('spots:sheet.audienceCity')).toBeNull();
    expect(screen.getByText('spots:sheet.visibilityFriends')).toBeOnTheScreen();
    await typeName('Casa di Anna');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
    await waitFor(() => expect(declareCalls()).toHaveLength(1));
    expect(declareCalls()[0]?.[1]).toMatchObject({ p_audience: 'friends' });
    mockCanCreateCitySpots = true;
  });

  it('di default la serata è solo per gli amici; chi ha il permesso la apre a tutta la città', async () => {
    await renderSheet();
    await fireEvent.press(screen.getByText('spots:sheet.audienceCity'));
    expect(screen.getByText('spots:sheet.visibilityCity')).toBeOnTheScreen();
    await typeName('Casa di Anna');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
    await waitFor(() => expect(declareCalls()).toHaveLength(1));
    expect(declareCalls()[0]?.[1]).toMatchObject({ p_audience: 'city' });
  });

  it('FORSE dichiara con intento maybe', async () => {
    await renderSheet();
    await typeName('Casa di Anna');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.maybe' }));
    await waitFor(() => expect(declareCalls()).toHaveLength(1));
    expect(declareCalls()[0]?.[1]).toMatchObject({ p_intent: 'maybe' });
  });

  it.each(['SPOT_LIMIT', 'OUT_OF_CITY', 'INVALID_SPOT_NAME', 'INVALID_SPOT_HOURS'])(
    "l'errore %s del server è tradotto e lo sheet resta aperto",
    async (code) => {
      fakeSupabase.rpc.mockImplementation(async (name: string) =>
        name === 'declare_at_spot'
          ? { data: null, error: { message: code } }
          : { data: [], error: null },
      );
      const onClose = await renderSheet();
      await typeName('Casa di Anna');
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
      expect(await screen.findByText(`errors:rpc.${code}`)).toBeOnTheScreen();
      expect(onClose).not.toHaveBeenCalled();
    },
  );

  it('invalida mappa e dichiarazione dopo la creazione', async () => {
    const { Wrapper, client } = createQueryWrapper();
    const invalidate = jest.spyOn(client, 'invalidateQueries');
    await render(<SpotSheet point={POINT} onClose={jest.fn()} />, { wrapper: Wrapper });
    await typeName('Casa di Anna');
    await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
    await waitFor(() => expect(invalidate).toHaveBeenCalledWith({ queryKey: ['cityMap'] }));
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['myDeclaration'] });
  });

  describe('orari (facoltativi)', () => {
    const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

    beforeEach(() =>
      jest.useFakeTimers({ now: new Date(2026, 11, 31, 15), doNotFake: ['setTimeout'] }),
    );
    afterEach(() => jest.useRealTimers());

    it('inizio e fine scelti arrivano al server come orari della città', async () => {
      await renderSheet();
      await typeName('Casa di Anna');
      await press('spots:sheet.start.add');
      await press('spots:sheet.start.later');
      await press('spots:sheet.end.add');
      expect(screen.getByText('21:30')).toBeOnTheScreen();
      expect(screen.getByText('00:30')).toBeOnTheScreen();
      await press('spots:sheet.going');
      await waitFor(() => expect(declareCalls()).toHaveLength(1));
      expect(declareCalls()[0]?.[1]).toMatchObject({ p_starts_at: '21:30', p_ends_at: '00:30' });
    });

    it('si può mettere solo l’inizio, e un orario tolto non viene inviato', async () => {
      await renderSheet();
      await typeName('Casa di Anna');
      await press('spots:sheet.start.add');
      await press('spots:sheet.end.add');
      await press('spots:sheet.end.remove');
      await press('spots:sheet.going');
      await waitFor(() => expect(declareCalls()).toHaveLength(1));
      expect(declareCalls()[0]?.[1]).toMatchObject({ p_starts_at: '21:00' });
      expect(declareCalls()[0]?.[1]).not.toHaveProperty('p_ends_at');
    });
  });

  describe('foto banner (facoltativa)', () => {
    const bannerCalls = () =>
      fakeSupabase.rpc.mock.calls.filter(([name]) => name === 'set_spot_banner');

    it('dopo la dichiarazione carica la foto, la collega allo spot e chiude', async () => {
      const onClose = await renderSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.bannerAdd' }));
      expect(await screen.findByTestId('spot-banner-preview')).toBeOnTheScreen();
      await typeName('Casa di Anna');
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(bannerCalls()[0]?.[1]).toEqual({
        p_venue_id: 's1',
        p_path: 'user-1/11111111-2222-4333-8444-555555555555.jpg',
      });
    });

    it('la foto scelta si può togliere: nessun banner caricato', async () => {
      const onClose = await renderSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.bannerAdd' }));
      await fireEvent.press(
        await screen.findByRole('button', { name: 'spots:sheet.bannerRemove' }),
      );
      expect(screen.queryByTestId('spot-banner-preview')).toBeNull();
      await typeName('Casa di Anna');
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
      await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
      expect(bannerCalls()).toHaveLength(0);
    });

    it('se il banner non si carica la serata resta dichiarata e lo sheet resta aperto con l’avviso', async () => {
      fakeSupabase.rpc.mockImplementation(async (name: string) => {
        if (name === 'declare_at_spot')
          return { data: [{ venue_id: 's1', declaration_id: 'd1' }], error: null };
        if (name === 'set_spot_banner') return { data: null, error: { message: 'NOT_FOUND' } };
        return { data: [], error: null };
      });
      const onClose = await renderSheet();
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.bannerAdd' }));
      await screen.findByTestId('spot-banner-preview');
      await typeName('Casa di Anna');
      await fireEvent.press(screen.getByRole('button', { name: 'spots:sheet.going' }));
      expect(await screen.findByText('spots:sheet.bannerFailed')).toBeOnTheScreen();
      expect(onClose).not.toHaveBeenCalled();
      expect(declareCalls()).toHaveLength(1);
    });
  });
});
