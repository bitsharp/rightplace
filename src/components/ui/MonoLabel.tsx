import type { ReactNode } from 'react';
import { StyleSheet, type TextProps } from 'react-native';

import type { ColorToken } from '@/theme/tokens';

import { Text } from './Text';

export type LabelTone = 'going' | 'maybe' | 'muted';

const TONE_COLOR: Record<LabelTone, ColorToken> = {
  going: 'going',
  maybe: 'maybe',
  muted: 'textSecondary',
};

type Props = {
  children: ReactNode;
  tone?: LabelTone;
  size?: 'small' | 'medium' | 'large';
} & Pick<TextProps, 'numberOfLines' | 'maxFontSizeMultiplier' | 'style'>;

const SIZE_VARIANT = { small: 'label10', medium: 'label11', large: 'label12' } as const;

export function MonoLabel({ children, tone = 'muted', size = 'small', style, ...rest }: Props) {
  return (
    <Text
      variant={SIZE_VARIANT[size]}
      color={TONE_COLOR[tone]}
      style={[styles.label, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({ label: { textTransform: 'uppercase' } });
