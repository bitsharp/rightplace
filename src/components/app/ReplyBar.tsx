import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import type { ReplyTarget } from '@/features/chat/domain/replyQuote';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, heights, radius, spacing } from '@/theme/tokens';

type Props = { target: ReplyTarget; onCancel: () => void };

// Above the composer while replying: who, the start of the message, and the ✕ that drops the reply.
export function ReplyBar({ target, onCancel }: Props) {
  const { t } = useTranslation('ui');
  return (
    <View testID="reply-bar" style={styles.bar}>
      <View style={styles.text}>
        <Text variant="label10" color="maybe">
          {t('reply.replyingTo', { handle: formatHandle(target.handle) })}
        </Text>
        <Text variant="body13" color="textSecondary" numberOfLines={1}>
          {target.kind === 'photo' ? t('reply.photo') : (target.snippet ?? '')}
        </Text>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('reply.cancel')}
        onPress={onCancel}
        hitSlop={spacing.sm}
        style={styles.cancel}
      >
        <Icon name="close" size={18} color="textSecondary" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.going,
    borderRadius: radius.segmented,
    backgroundColor: colors.surface,
  },
  text: { flex: 1, paddingVertical: spacing.sm, gap: 2 },
  cancel: {
    width: heights.minTapTarget,
    height: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
