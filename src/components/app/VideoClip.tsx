import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { hasNativeModule } from '@/features/auth/nativeSupport';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  uri: string;
  // A number for a frame in a list, or absent to fill the parent (full-screen viewer).
  height?: number;
  // Only the clip on screen plays; the others show their first frame with a play symbol.
  playing: boolean;
  muted?: boolean;
  contentFit?: 'cover' | 'contain';
  label: string;
};

// Videos of posts, stories and the night chat (Miro, Dec 2026). Like photos they come from short-lived signed URLs and
// are never saved on the phone (principle 5): expo-video streams them, no download and no share button.
export function VideoClip(props: Props) {
  // An `eas update` can reach a build made before expo-video was added: there the module is missing and importing
  // it would crash, so the clip asks for an app update instead.
  if (!hasNativeModule('ExpoVideo')) return <UpdateNeeded height={props.height} />;
  return <NativeClip {...props} />;
}

function NativeClip({ uri, height, playing, muted = false, contentFit = 'cover', label }: Props) {
  // Lazy on purpose (see VideoClip): only reached once hasNativeModule('ExpoVideo') said yes.
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useVideoPlayer, VideoView }: typeof import('expo-video') = require('expo-video');
  const player = useVideoPlayer(uri, (created) => {
    created.loop = true;
  });
  useEffect(() => applyPlayback(player, playing, muted), [player, playing, muted]);
  return (
    <View style={height === undefined ? styles.fill : { height, width: '100%' }}>
      <VideoView
        player={player}
        contentFit={contentFit}
        nativeControls={false}
        allowsPictureInPicture={false}
        accessible
        accessibilityLabel={label}
        style={StyleSheet.absoluteFill}
      />
      {playing ? null : <PlayBadge />}
    </View>
  );
}

type Player = import('expo-video').VideoPlayer;

// The native player is an imperative object: it is driven from an effect, never during render.
function applyPlayback(player: Player, playing: boolean, muted: boolean): void {
  player.muted = muted || !playing;
  if (playing) player.play();
  else player.pause();
}

function PlayBadge() {
  return (
    <View pointerEvents="none" style={styles.badgeBox}>
      <View testID="video-play-badge" accessibilityElementsHidden style={styles.badge}>
        <Icon name="play" size={22} color="text" />
      </View>
    </View>
  );
}

function UpdateNeeded({ height }: { height?: number }) {
  const { t } = useTranslation('ui');
  return (
    <View style={[height === undefined ? styles.fill : { height }, styles.update]}>
      <Icon name="play" color="textSecondary" />
      <Text variant="body13" color="textSecondary" style={styles.updateText}>
        {t('video.updateApp')}
      </Text>
    </View>
  );
}

const BADGE = 48;
const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%' },
  badgeBox: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  badge: {
    width: BADGE,
    height: BADGE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.overlay,
  },
  update: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surface,
  },
  updateText: { textAlign: 'center' },
});
