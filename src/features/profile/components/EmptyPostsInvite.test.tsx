import { fireEvent, render, screen } from '@testing-library/react-native';

import { EmptyPostsInvite } from './EmptyPostsInvite';

describe('EmptyPostsInvite', () => {
  it('con una serata dichiarata invita a pubblicare e apre il nuovo post', async () => {
    const onPost = jest.fn();
    await render(<EmptyPostsInvite canPost onPost={onPost} />);
    expect(screen.getByText('profile:posts.inviteTitle')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'profile:posts.inviteCta' }));
    expect(onPost).toHaveBeenCalled();
  });

  it('senza serata dichiarata spiega come arrivarci e non mostra il bottone', async () => {
    await render(<EmptyPostsInvite canPost={false} onPost={jest.fn()} />);
    expect(screen.getByText('profile:posts.inviteNeedsNight')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'profile:posts.inviteCta' })).toBeNull();
  });
});
