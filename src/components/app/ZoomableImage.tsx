import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated from 'react-native-reanimated';

import { isVideoUri } from '@/lib/videos/mediaKind';

import type { Size } from './photoViewerMath';
import { ScenePlaceholder } from './PhotoFrame';
import { useZoomGestures } from './useZoomGestures';
import { VideoClip } from './VideoClip';

type Props = {
  size: Size;
  uri?: string;
  // Signed URLs change on every request and photos are ephemeral (principle 5): memory cache only, under a stable key.
  cacheKey?: string;
  scene?: number;
  label: string;
  onZoomChange: (zoomed: boolean) => void;
  onDismiss: () => void;
  // The page on screen: only its video plays, with sound.
  active?: boolean;
};

// One page of the viewer: a photo contained in the screen, zoomable and draggable, or a video that plays while on screen.
export function ZoomableImage({
  size,
  uri,
  cacheKey,
  scene = 0,
  label,
  onZoomChange,
  onDismiss,
  active = true,
}: Props) {
  if (uri && isVideoUri(uri)) {
    return (
      <View testID="viewer-video" style={{ width: size.width, height: size.height }}>
        <VideoClip uri={uri} playing={active} contentFit="contain" label={label} />
      </View>
    );
  }
  return (
    <ZoomablePhoto
      size={size}
      uri={uri}
      cacheKey={cacheKey}
      scene={scene}
      label={label}
      onZoomChange={onZoomChange}
      onDismiss={onDismiss}
    />
  );
}

function ZoomablePhoto({
  size,
  uri,
  cacheKey,
  scene = 0,
  label,
  onZoomChange,
  onDismiss,
}: Omit<Props, 'active'>) {
  const { gesture, style } = useZoomGestures({ size, onZoomChange, onDismiss });
  const [loaded, setLoaded] = useState(false);
  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        testID="zoomable-image"
        style={[{ width: size.width, height: size.height }, style]}
      >
        {loaded ? null : <ScenePlaceholder height={size.height} scene={scene} />}
        {uri ? (
          <Image
            source={cacheKey ? { uri, cacheKey } : { uri }}
            cachePolicy={cacheKey ? 'memory' : undefined}
            contentFit="contain"
            accessible
            accessibilityLabel={label}
            onLoad={() => setLoaded(true)}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
      </Animated.View>
    </GestureDetector>
  );
}
