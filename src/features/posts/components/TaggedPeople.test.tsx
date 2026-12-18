import { fireEvent, render, screen } from '@testing-library/react-native';

import { TaggedPeople } from './TaggedPeople';

describe('TaggedPeople', () => {
  it('mostra le persone taggate e apre il profilo al tocco', async () => {
    const onOpen = jest.fn();
    await render(
      <TaggedPeople
        tags={[
          { userId: 'u2', handle: 'volpe.viola' },
          { userId: 'u3', handle: 'gatto.blu' },
        ]}
        onOpen={onOpen}
      />,
    );
    expect(screen.getByText('feed:tags.with')).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('@gatto.blu'));
    expect(onOpen).toHaveBeenCalledWith('gatto.blu');
  });

  it('senza tag non mostra nulla', async () => {
    await render(<TaggedPeople tags={[]} onOpen={jest.fn()} />);
    expect(screen.queryByTestId('tagged-people')).toBeNull();
  });
});
