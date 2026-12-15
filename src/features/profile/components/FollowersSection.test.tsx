import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { FollowersSection } from './FollowersSection';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('../avatar/hooks', () => ({ useAvatarUrls: () => new Map() }));
jest.mock('@/features/friends/hooks', () => ({
  useFollowers: () => ({
    data: [
      {
        userId: 'u1',
        handle: 'francesco.reale',
        ageBand: '18-24',
        gender: 'male',
        isCreator: false,
        iFollow: false,
      },
      {
        userId: 'u2',
        handle: 'lince.rosso',
        ageBand: '25-34',
        gender: 'female',
        isCreator: false,
        iFollow: true,
      },
    ],
  }),
  useRemoveFollower: () => ({ mutate: jest.fn() }),
  useRequestFollow: () => ({ mutate: mockRequest }),
}));
const mockRequest = jest.fn();

describe('FollowersSection', () => {
  it('handle e fascia restano su una riga e il blocco testo si restringe accanto a Rimuovi', async () => {
    await render(<FollowersSection />);
    const handle = screen.getByText('@francesco.reale');
    expect(handle.props.numberOfLines).toBe(1);
    expect(handle.props.ellipsizeMode).toBe('tail');
    expect(StyleSheet.flatten(handle.parent?.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
    expect(screen.getAllByRole('button', { name: /followers.a11yRemove/ })).toHaveLength(2);
  });

  it('a chi mi segue e io non seguo propone "Segui anche tu"', async () => {
    await render(<FollowersSection />);
    const buttons = screen.getAllByRole('button', { name: /follow.a11yRequest/ });
    expect(buttons).toHaveLength(1);
    await fireEvent.press(buttons[0]!);
    expect(mockRequest).toHaveBeenCalledWith('u1');
    expect(screen.getByText('ui:follow.requested')).toBeOnTheScreen();
  });
});
