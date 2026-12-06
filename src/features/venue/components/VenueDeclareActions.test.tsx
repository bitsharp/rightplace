import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';

import { usePrePermissionStore } from '@/features/notifications/prePermission';
import { fakeSupabase, setFakeRpc } from '@/test/fakeSupabase';
import { createQueryWrapper } from '@/test/queryWrapper';

import type { DeclarationState } from '../domain/declarationState';
import { VenueDeclareActions } from './VenueDeclareActions';

const none: DeclarationState = { kind: 'none' };
const elsewhere: DeclarationState = { kind: 'elsewhere', venueName: 'Sunset Rooftop' };
const here = (intent: 'going' | 'maybe'): DeclarationState => ({
  kind: 'here',
  intent,
  expiresAt: '2026-11-07T04:00:00Z',
});

const rpcNames = () => fakeSupabase.rpc.mock.calls.map(([name]) => name);
const going = () => screen.getByRole('button', { name: 'venue:declare.going' });
const maybe = () => screen.getByRole('button', { name: 'venue:declare.maybe' });

async function renderActions(state: DeclarationState, onOpenOptions = jest.fn()) {
  const { Wrapper } = createQueryWrapper();
  setFakeRpc({});
  await render(
    <VenueDeclareActions
      target={{ kind: 'night', id: 'v1' }}
      venue={{ id: 'v1', name: 'Arena Club' }}
      state={state}
      onOpenOptions={onOpenOptions}
    />,
    { wrapper: Wrapper },
  );
  return onOpenOptions;
}

describe('VenueDeclareActions', () => {
  describe('senza dichiarazione', () => {
    it('mostra "Ci vado" pieno e "Forse" con il contorno, senza Annulla', async () => {
      await renderActions(none);
      expect(going()).toBeOnTheScreen();
      expect(maybe()).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'venue:declare.cancel' })).toBeNull();
    });

    it('un solo tap su "Ci vado" dichiara la serata del locale', async () => {
      await renderActions(none);
      await fireEvent.press(going());
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'going',
          p_venue_id: 'v1',
        }),
      );
    });

    it('un solo tap su "Forse" dichiara con l’intenzione Forse', async () => {
      await renderActions(none);
      await fireEvent.press(maybe());
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'maybe',
          p_venue_id: 'v1',
        }),
      );
    });

    it('per una serata di un creator dichiara su event_id', async () => {
      const { Wrapper } = createQueryWrapper();
      setFakeRpc({});
      await render(
        <VenueDeclareActions
          target={{ kind: 'event', id: 'e1' }}
          venue={{ id: 'v1', name: 'Arena Club' }}
          state={none}
          onOpenOptions={jest.fn()}
        />,
        { wrapper: Wrapper },
      );
      await fireEvent.press(going());
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'going',
          p_event_id: 'e1',
        }),
      );
    });

    it('alla prima dichiarazione propone le notifiche subito, anche su iOS (non c’è nessun foglio da attendere)', async () => {
      jest.replaceProperty(Platform, 'OS', 'ios');
      usePrePermissionStore.setState({ open: false, permissionVersion: 0 });
      await renderActions(none);
      await fireEvent.press(going());
      await waitFor(() => expect(usePrePermissionStore.getState().open).toBe(true));
    });
  });

  describe('con una dichiarazione in un altro locale', () => {
    it('i bottoni dicono che sostituiscono la precedente e dichiarano qui', async () => {
      await renderActions(elsewhere);
      expect(
        screen.getByText('venue:declare.replaces({"venue":"Sunset Rooftop"})'),
      ).toBeOnTheScreen();
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.maybeHere' }));
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'maybe',
          p_venue_id: 'v1',
        }),
      );
      expect(screen.getByRole('button', { name: 'venue:declare.goingHere' })).toBeOnTheScreen();
    });
  });

  describe('già dichiarato qui', () => {
    it('dice com’è la serata e lascia solo i bottoni piccoli: l’altra intenzione e Annulla', async () => {
      await renderActions(here('going'));
      expect(screen.getByText('venue:ctaStatus.going')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'venue:declare.maybe' })).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'venue:declare.cancel' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'venue:declare.going' })).toBeNull();
    });

    it('con "Forse" dichiarato lo stato è Forse e il bottone per cambiare è "Ci vado"', async () => {
      await renderActions(here('maybe'));
      expect(screen.getByText('venue:ctaStatus.maybe')).toBeOnTheScreen();
      expect(screen.getByRole('button', { name: 'venue:declare.going' })).toBeOnTheScreen();
      expect(screen.queryByRole('button', { name: 'venue:declare.maybe' })).toBeNull();
    });

    it('un tap sull’altro bottone cambia l’intenzione', async () => {
      await renderActions(here('going'));
      await fireEvent.press(maybe());
      await waitFor(() =>
        expect(fakeSupabase.rpc).toHaveBeenCalledWith('declare', {
          p_intent: 'maybe',
          p_venue_id: 'v1',
        }),
      );
    });

    it('Annulla chiede conferma, poi toglie la dichiarazione', async () => {
      await renderActions(here('going'));
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.cancel' }));
      expect(screen.getByText('venue:declare.cancelConfirm')).toBeOnTheScreen();
      expect(rpcNames()).not.toContain('undeclare');
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.confirmYes' }));
      await waitFor(() => expect(rpcNames()).toContain('undeclare'));
    });

    it('"Mantieni" rinuncia ad annullare', async () => {
      await renderActions(here('going'));
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.cancel' }));
      await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.confirmNo' }));
      expect(screen.queryByText('venue:declare.cancelConfirm')).toBeNull();
      expect(rpcNames()).not.toContain('undeclare');
    });
  });

  it('"Altre opzioni" apre il foglio della serata (scadenza, Chiedi all’AI, rimuovi la mia icona)', async () => {
    const onOpenOptions = await renderActions(here('going'));
    await fireEvent.press(screen.getByRole('button', { name: 'venue:declare.more' }));
    expect(onOpenOptions).toHaveBeenCalledTimes(1);
  });

  it('un errore del server lo scrive sotto i bottoni', async () => {
    const { Wrapper } = createQueryWrapper();
    fakeSupabase.rpc.mockResolvedValue({ data: null, error: { message: 'VENUE_NOT_ACTIVE' } });
    await render(
      <VenueDeclareActions
        target={{ kind: 'night', id: 'v1' }}
        venue={{ id: 'v1', name: 'Arena Club' }}
        state={none}
        onOpenOptions={jest.fn()}
      />,
      { wrapper: Wrapper },
    );
    await fireEvent.press(going());
    expect(await screen.findByText('errors:rpc.VENUE_NOT_ACTIVE')).toBeOnTheScreen();
  });
});
