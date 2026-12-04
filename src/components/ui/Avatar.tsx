import { Image } from 'expo-image';
import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts } from '@/theme/tokens';

import { useAvatarViewer } from './avatarViewerStore';
import { Text } from './Text';

export type AvatarIntent = 'going' | 'maybe' | 'neutral';

// Signed URLs change on every request: the cache key (the user id) keeps the picture in memory under a
// stable name, and never on disk (principle 1: the photo is private to the owner and accepted followers).
export type AvatarPhoto = { uri: string; cacheKey: string };

// Where a visible photo can be enlarged (full screen, one shared viewer: AvatarViewerHost):
//  - 'tap' where tapping the avatar does nothing else;
//  - 'longPress' where the tap already does something (opens a profile, a story...): `onPress` is that same action,
//    because the avatar then sits between the touch and the row around it.
// Without the prop, or with only the initial (no photo granted by the server), the avatar is inert.
type EnlargeProps =
  | { enlarge?: undefined; onPress?: undefined }
  | { enlarge: 'tap'; onPress?: undefined }
  | { enlarge: 'longPress'; onPress?: () => void };

type Props = EnlargeProps & {
  intent: AvatarIntent;
  initial?: string;
  size?: number;
  // Only passed when the server returned a URL, i.e. the viewer is allowed to see the photo.
  photo?: AvatarPhoto;
  // The picture finished loading or failed: a map marker (a frozen bitmap) waits for this to capture it.
  onPhotoSettled?: () => void;
};

const INTENT_COLORS: Record<AvatarIntent, { borderColor: string; backgroundColor: string }> = {
  going: { borderColor: colors.going, backgroundColor: colors.goingSoft },
  maybe: { borderColor: colors.maybe, backgroundColor: colors.maybeSoft },
  neutral: { borderColor: colors.border, backgroundColor: colors.neutralSoft },
};

// An expired or broken URL falls back to the initial; a new URL gets a fresh attempt.
function usePhotoFailed(uri: string | undefined) {
  const [failedUri, setFailedUri] = useState<string | null>(null);
  return {
    failed: uri !== undefined && failedUri === uri,
    markFailed: () => setFailedUri(uri ?? null),
  };
}

export function Avatar(props: Props) {
  const { intent, initial, size = 44, photo, onPhotoSettled } = props;
  const { failed, markFailed } = usePhotoFailed(photo?.uri);
  const showPhoto = photo !== undefined && !failed;
  const circle = (
    <View
      testID="avatar"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.circle,
        { width: size, height: size, borderRadius: size / 2 },
        INTENT_COLORS[intent],
      ]}
    >
      {showPhoto ? (
        <Image
          testID="avatar-image"
          source={{ uri: photo.uri, cacheKey: photo.cacheKey }}
          cachePolicy="memory"
          contentFit="cover"
          onLoad={onPhotoSettled}
          onError={() => {
            markFailed();
            onPhotoSettled?.();
          }}
          style={StyleSheet.absoluteFill}
        />
      ) : initial ? (
        <Text style={[styles.initial, { fontSize: Math.round(size * 0.36) }]}>
          {initial.toUpperCase()}
        </Text>
      ) : null}
    </View>
  );
  if (props.enlarge === undefined || !showPhoto) return circle;
  return (
    <Enlarger photo={photo} mode={props.enlarge} onPress={props.onPress}>
      {circle}
    </Enlarger>
  );
}

type EnlargerProps = {
  photo: AvatarPhoto;
  mode: 'tap' | 'longPress';
  onPress?: () => void;
  children: ReactElement;
};

function Enlarger({ photo, mode, onPress, children }: EnlargerProps) {
  const { t } = useTranslation('ui');
  const open = useAvatarViewer((state) => state.open);
  const enlarge = () => open(photo);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('avatar.enlarge')}
      accessibilityHint={mode === 'longPress' ? t('avatar.enlargeHint') : undefined}
      accessibilityActions={[{ name: 'enlarge', label: t('avatar.enlarge') }]}
      onAccessibilityAction={enlarge}
      // `disabled={false}` makes the avatar the touch target even without a tap action of its own
      disabled={false}
      onPress={mode === 'tap' ? enlarge : onPress}
      onLongPress={mode === 'longPress' ? enlarge : undefined}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  circle: { borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  initial: { fontFamily: fonts.display, lineHeight: undefined },
});
