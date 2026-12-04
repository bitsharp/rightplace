import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { KeyboardAvoidingView, KeyboardProvider } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AvatarViewerHost } from '@/components/app/AvatarViewerHost';
import { colors, radius, spacing } from '@/theme/tokens';

import { shouldDismissSheet } from './sheetGesture';
import { useKeyboardVisible } from './useKeyboardVisible';

type Props = {
  visible: boolean;
  onClose: () => void;
  // Fires when the Modal is fully gone (iOS only): the moment it is safe to present something native.
  onDismiss?: () => void;
  children?: ReactNode;
};

function useDragToDismiss(onClose: () => void) {
  const [translateY] = useState(() => new Animated.Value(0));
  const [height, setHeight] = useState(0);
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => translateY.setValue(Math.max(0, gesture.dy)),
        onPanResponderRelease: (_, { dy, vy }) => {
          if (shouldDismissSheet({ dy, vy, height })) return onClose();
          Animated.spring(translateY, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [height, onClose, translateY],
  );
  return { translateY, responder, setHeight };
}

export function Sheet({ visible, onClose, onDismiss, children }: Props) {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  // Never taller than the screen below the status bar / notch: what does not fit scrolls inside the sheet.
  const maxHeight = windowHeight - insets.top - spacing.xl;
  const { translateY, responder, setHeight } = useDragToDismiss(onClose);
  const keyboardVisible = useKeyboardVisible();
  const bottomPadding = (keyboardVisible ? 0 : insets.bottom) + spacing.lg;

  useEffect(() => {
    if (visible) translateY.setValue(0);
  }, [visible, translateY]);

  return (
    <Modal
      visible={visible}
      testID="sheet-modal"
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onDismiss={onDismiss}
      statusBarTranslucent
      navigationBarTranslucent
    >
      {/* A Modal is its own native window (on Android, edge-to-edge: it never resizes for the keyboard),
          so the app-level KeyboardProvider does not reach it: it gets its own, and one strategy for
          both platforms, the library's padding. */}
      <KeyboardProvider statusBarTranslucent navigationBarTranslucent>
        <KeyboardAvoidingView
          testID="sheet-keyboard-avoider"
          behavior="padding"
          style={styles.root}
        >
          <Backdrop onClose={onClose} />
          <View
            testID="sheet-panel"
            style={styles.shrink}
            accessibilityViewIsModal
            onAccessibilityEscape={onClose}
          >
            <Animated.View
              testID="sheet-surface"
              onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
              style={[
                styles.panel,
                { maxHeight, paddingBottom: bottomPadding, transform: [{ translateY }] },
              ]}
              {...responder.panHandlers}
            >
              <View testID="sheet-handle" style={styles.handle} />
              <ScrollView
                testID="sheet-content"
                style={styles.shrink}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {children}
              </ScrollView>
            </Animated.View>
          </View>
        </KeyboardAvoidingView>
        {/* Avatars inside the sheet enlarge in a viewer presented from this Modal (see AvatarViewerHost). */}
        <AvatarViewerHost />
      </KeyboardProvider>
    </Modal>
  );
}

// Pointer-only: screen readers close the sheet with the escape gesture / Android back.
function Backdrop({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation('ui');
  return (
    <Pressable
      testID="sheet-backdrop"
      accessibilityRole="button"
      accessibilityLabel={t('sheet.close')}
      onPress={onClose}
      style={StyleSheet.absoluteFill}
    >
      <View style={styles.backdrop} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { flex: 1, backgroundColor: colors.backdrop },
  shrink: { flexShrink: 1 },
  content: { gap: spacing.lg },
  panel: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.cardLarge,
    borderTopRightRadius: radius.cardLarge,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.sm,
    gap: spacing.lg,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
    marginBottom: spacing.xs,
  },
});
