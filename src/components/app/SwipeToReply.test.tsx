import { act, render, screen } from '@testing-library/react-native';
import * as Haptics from 'expo-haptics';
import { Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils';

import { SwipeToReply } from './SwipeToReply';

const renderSwipe = (onReply = jest.fn(), enabled = true) =>
  render(
    <GestureHandlerRootView>
      <SwipeToReply onReply={onReply} enabled={enabled}>
        <Text>bolla</Text>
      </SwipeToReply>
    </GestureHandlerRootView>,
  );

const swipe = (translationX: number) =>
  act(async () => {
    fireGestureHandler(getByGestureTestId('swipe-reply'), [{ translationX: 10 }, { translationX }]);
  });

describe('SwipeToReply', () => {
  it('uno scorrimento a destra oltre la soglia attiva la risposta, con haptics', async () => {
    const onReply = jest.fn();
    await renderSwipe(onReply);
    expect(screen.getByText('bolla')).toBeOnTheScreen();
    await swipe(90);
    expect(onReply).toHaveBeenCalledTimes(1);
    expect(Haptics.selectionAsync).toHaveBeenCalled();
  });

  it('uno scorrimento corto non fa nulla', async () => {
    const onReply = jest.fn();
    await renderSwipe(onReply);
    await swipe(20);
    expect(onReply).not.toHaveBeenCalled();
  });

  it('spento (messaggio in invio o fallito) non risponde', async () => {
    const onReply = jest.fn();
    await renderSwipe(onReply, false);
    await swipe(120);
    expect(onReply).not.toHaveBeenCalled();
  });
});
