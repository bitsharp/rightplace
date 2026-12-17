import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { Alert, Text } from 'react-native';

import { cityRegion } from '../domain/region';
import { MapStage } from './MapStage';
import { tabBarInset } from '@/components/app/tabBarInset';

import { CARD_HEIGHT, CAROUSEL_INSET } from './VenueCarouselCard';

const baseProps = {
  city: { slug: 'milano', name: 'Milano', lat: 45.4642, lng: 9.19, defaultZoom: 13 },
  layers: { hotSpots: [], friendOnly: [], spots: [] },
  you: null,
  onOpenVenue: jest.fn(),
  onOpenSearch: jest.fn(),
};

describe('MapStage compatta', () => {
  it('mostra solo la mappa: niente hint né legenda', async () => {
    await render(<MapStage {...baseProps} />);
    expect(screen.getByTestId('map-view')).toBeOnTheScreen();
    expect(screen.queryByText(/map:hint/)).toBeNull();
    expect(screen.queryByText('map:legend.tonight')).toBeNull();
    expect(screen.queryByText('map:legend.usually')).toBeNull();
  });

  it('la mappa compatta ha il velo luminoso', async () => {
    await render(<MapStage {...baseProps} />);
    expect(screen.getByTestId('map-vignette', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('la mappa occupa tutto lo spazio: una sola MapView, niente pannello né schermo intero', async () => {
    await render(<MapStage {...baseProps} />);
    expect(screen.getAllByTestId('map-view')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'map:fullscreen.open' })).toBeNull();
    expect(screen.queryByTestId('map-fullscreen')).toBeNull();
  });

  it('il bottone legenda mostra e nasconde la legenda sopra la mappa', async () => {
    await render(<MapStage {...baseProps} />);
    expect(screen.getByRole('button', { name: 'map:legend.show' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'map:legend.show' }));
    expect(screen.getByText('map:legend.tonight')).toBeOnTheScreen();
    expect(screen.getAllByTestId('map-view')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'map:legend.hide' }));
    expect(screen.queryByText('map:legend.tonight')).toBeNull();
  });

  it('la mappa ricorda la regione spostata anche se il carosello cambia', async () => {
    const region = { latitude: 45.5, longitude: 9.2, latitudeDelta: 0.01, longitudeDelta: 0.02 };
    const { rerender } = await render(<MapStage {...baseProps} bottom={<Text>uno</Text>} />);
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', region);
    await rerender(<MapStage {...baseProps} bottom={<Text>due</Text>} />);
    expect(screen.getByTestId('map-view').props.initialRegion).toEqual(region);
  });

  it('mette il carosello sopra la mappa, in basso', async () => {
    await render(<MapStage {...baseProps} bottom={<Text>carosello</Text>} />);
    expect(screen.getByText('carosello')).toBeOnTheScreen();
    expect(screen.getByTestId('map-bottom')).toBeOnTheScreen();
  });

  it('il carosello sta sopra la tab bar flottante, non sotto', async () => {
    await render(<MapStage {...baseProps} bottom={<Text>carosello</Text>} />);
    expect(screen.getByTestId('map-bottom')).toHaveStyle({ bottom: tabBarInset(0) });
  });

  it('lascia sopra il carosello l’attribuzione "Maps / Legal" di Apple Maps', async () => {
    await render(<MapStage {...baseProps} />);
    const { bottom } = screen.getByTestId('map-view').props.mapPadding;
    expect(bottom).toBe(CAROUSEL_INSET + tabBarInset(0));
    expect(CAROUSEL_INSET).toBeGreaterThan(CARD_HEIGHT);
  });

  it('quando la città cambia la mappa si ricentra sulla nuova città, anche se avevi spostato la vista', async () => {
    const panned = { latitude: 45.4, longitude: 9.1, latitudeDelta: 0.02, longitudeDelta: 0.03 };
    const lasPalmas = {
      slug: 'las-palmas',
      name: 'Las Palmas',
      lat: 28.1235,
      lng: -15.4134,
      defaultZoom: 13,
    };
    const { rerender } = await render(<MapStage {...baseProps} />);
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', panned);
    await rerender(<MapStage {...baseProps} city={lasPalmas} />);
    expect(screen.getByTestId('map-view').props.initialRegion).toEqual(cityRegion(lasPalmas));
  });

  it('mette il titolo sopra la mappa compatta', async () => {
    await render(<MapStage {...baseProps} header={<Text>intestazione</Text>} />);
    expect(screen.getByText('intestazione')).toBeOnTheScreen();
  });

  it('filtri, legenda e posizione sono nella stessa colonna di controlli', async () => {
    const onOpenSearch = jest.fn();
    await render(<MapStage {...baseProps} onOpenSearch={onOpenSearch} />);
    const column = screen.getByTestId('map-controls');
    expect(within(column).getAllByRole('button')).toHaveLength(3);
    await fireEvent.press(screen.getByRole('button', { name: 'map:header.filters' }));
    expect(onOpenSearch).toHaveBeenCalledTimes(1);
  });

  describe('"vai alla mia posizione"', () => {
    const animateToRegion = () =>
      jest.requireMock<{ __animateToRegion: jest.Mock }>('react-native-maps').__animateToRegion;

    beforeEach(() => {
      animateToRegion().mockClear();
      jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    it('con la posizione attiva centra la mappa sulla cella grossolana', async () => {
      await render(<MapStage {...baseProps} you={{ lat: 45.47, lng: 9.2 }} />);
      await fireEvent.press(screen.getByRole('button', { name: 'map:locate' }));
      expect(animateToRegion().mock.calls[0]?.[0]).toMatchObject({
        latitude: 45.47,
        longitude: 9.2,
      });
      expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('con la posizione spenta avvisa e offre di attivarla, senza muovere la mappa', async () => {
      const onEnableLocation = jest.fn();
      await render(<MapStage {...baseProps} onEnableLocation={onEnableLocation} />);
      await fireEvent.press(screen.getByRole('button', { name: 'map:locate' }));
      expect(animateToRegion()).not.toHaveBeenCalled();
      const [title, body, buttons] = jest.mocked(Alert.alert).mock.calls[0] ?? [];
      expect(title).toBe('map:locateOff.title');
      expect(body).toBe('map:locateOff.body');
      const enable = buttons?.find((button) => button.text === 'map:locateOff.enable');
      enable?.onPress?.();
      expect(onEnableLocation).toHaveBeenCalledTimes(1);
    });
  });
});

describe('MapStage: richiesta di inquadratura da una card del carosello', () => {
  const animateToRegion = jest.requireMock<{ __animateToRegion: jest.Mock }>(
    'react-native-maps',
  ).__animateToRegion;
  beforeEach(() => animateToRegion.mockClear());

  it("porta la camera sul locale e ne mostra l'anello", async () => {
    const point = { lat: 45.47, lng: 9.2 };
    await render(
      <MapStage
        {...baseProps}
        venueFocus={{ point, delta: 0.008, animated: true }}
        highlight={{ venueId: 'v1', point, animated: true }}
      />,
    );
    expect(animateToRegion).toHaveBeenCalledTimes(1);
    expect(animateToRegion.mock.calls[0]?.[0]).toMatchObject({
      latitude: 45.47,
      latitudeDelta: 0.008,
    });
    expect(
      screen.getByTestId('marker-highlight', { includeHiddenElements: true }),
    ).toBeOnTheScreen();
  });
});

describe('MapStage: all’apertura si vedono tutti gli amici', () => {
  const animateToRegion = jest.requireMock<{ __animateToRegion: jest.Mock }>(
    'react-native-maps',
  ).__animateToRegion;
  const friendVenue = {
    venueId: 'far',
    name: 'Lontano',
    kind: 'club' as const,
    lat: 45.6,
    lng: 9.4,
    typicalLevel: 0 as const,
    goingBand: null,
    maybeBand: null,
    isHotSpot: false,
    isSponsored: false,
    friendsGoing: ['volpe.viola'],
    friendIds: ['u2'],
    friendsCount: 1,
    isSpot: false,
  };
  const withFriend = { hotSpots: [], spots: [], friendOnly: [friendVenue] };
  beforeEach(() => animateToRegion.mockClear());

  it('con un amico fuori vista allarga la mappa una volta sola', async () => {
    const { rerender } = await render(<MapStage {...baseProps} />);
    expect(animateToRegion).not.toHaveBeenCalled();
    await rerender(<MapStage {...baseProps} layers={withFriend} />);
    expect(animateToRegion).toHaveBeenCalledTimes(1);
    await rerender(<MapStage {...baseProps} layers={{ ...withFriend }} />);
    expect(animateToRegion).toHaveBeenCalledTimes(1);
  });

  it('senza amici la mappa resta sulla vista della città', async () => {
    await render(<MapStage {...baseProps} />);
    expect(animateToRegion).not.toHaveBeenCalled();
  });
});

describe('MapStage: scelta del punto dal tasto + (Miro, dic 2026)', () => {
  const picking = (extra = {}) => ({
    ...baseProps,
    picking: true,
    onPickSpot: jest.fn(),
    onPickCancel: jest.fn(),
    ...extra,
  });

  it('senza scelta in corso non mostra il segnaposto', async () => {
    await render(<MapStage {...baseProps} />);
    expect(screen.queryByTestId('spot-pick-pin')).toBeNull();
  });

  it('durante la scelta mostra il segnaposto e nasconde il carosello', async () => {
    await render(<MapStage {...picking()} bottom={<Text>carosello</Text>} />);
    expect(screen.getByTestId('spot-pick-pin')).toBeOnTheScreen();
    expect(screen.queryByText('carosello')).toBeNull();
  });

  it('"Crea qui" senza spostare la mappa sceglie il centro della città', async () => {
    const props = picking();
    await render(<MapStage {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:pick.confirm' }));
    expect(props.onPickSpot).toHaveBeenCalledWith({ lat: 45.4642, lng: 9.19 });
  });

  it('"Crea qui" sceglie il centro della mappa dove l’hai spostata', async () => {
    const props = picking();
    const region = { latitude: 45.5, longitude: 9.2, latitudeDelta: 0.01, longitudeDelta: 0.02 };
    await render(<MapStage {...props} />);
    await fireEvent(screen.getByTestId('map-view'), 'regionChangeComplete', region);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:pick.confirm' }));
    expect(props.onPickSpot).toHaveBeenCalledWith({ lat: 45.5, lng: 9.2 });
  });

  it('"Annulla" chiude la scelta', async () => {
    const props = picking();
    await render(<MapStage {...props} />);
    await fireEvent.press(screen.getByRole('button', { name: 'spots:pick.cancel' }));
    expect(props.onPickCancel).toHaveBeenCalledTimes(1);
    expect(props.onPickSpot).not.toHaveBeenCalled();
  });
});
