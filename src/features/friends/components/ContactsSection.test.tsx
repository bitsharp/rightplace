import { render, screen } from '@testing-library/react-native';

import { ContactsSection } from './ContactsSection';

const mockRefresh = jest.fn();
let mockRegistered = false;
let mockKnown = true;

jest.mock('expo-router', () => ({
  useFocusEffect: (effect: () => void) => {
    const { useEffect } = jest.requireActual<typeof import('react')>('react');
    useEffect(effect, [effect]);
  },
}));
jest.mock('@/features/auth/useSession', () => ({
  useSession: () => ({ profile: { contactsOptIn: true } }),
}));
jest.mock('../useContactSuggestions', () => ({
  useContactSuggestions: () => ({
    find: jest.fn(),
    refresh: mockRefresh,
    loading: false,
    result: null,
    errorCode: null,
  }),
}));
jest.mock('../useFindMeByPhone', () => ({
  useFindMeByPhone: () => ({
    number: '',
    setNumber: jest.fn(),
    status: 'idle',
    save: jest.fn(),
    clear: jest.fn(),
    registered: mockRegistered,
    known: mockKnown,
  }),
}));

describe('ContactsSection', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRegistered = false;
    mockKnown = true;
  });

  it('quando la tab torna in primo piano rifà il confronto con la rubrica', async () => {
    await render(<ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />);
    expect(mockRefresh).toHaveBeenCalled();
  });

  it('rifà il confronto una volta sola per ogni ritorno, non a ogni render', async () => {
    const { rerender } = await render(
      <ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />,
    );
    await rerender(<ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });

  it('se il mio numero non è registrato propone "Trovami dal numero"', async () => {
    await render(<ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />);
    expect(screen.getByText('profile:findMe.title')).toBeOnTheScreen();
  });

  it('con il numero già registrato non lo propone', async () => {
    mockRegistered = true;
    await render(<ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />);
    expect(screen.queryByText('profile:findMe.title')).toBeNull();
  });

  it('finché il server non ha risposto non lo propone', async () => {
    mockKnown = false;
    await render(<ContactsSection onAction={jest.fn()} onLongPress={jest.fn()} />);
    expect(screen.queryByText('profile:findMe.title')).toBeNull();
  });
});
