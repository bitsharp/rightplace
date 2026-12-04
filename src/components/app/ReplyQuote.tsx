import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import type { ReplyQuote } from '@/features/chat/domain/replyQuote';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, radius, spacing } from '@/theme/tokens';

type Props = {
  quote: ReplyQuote;
  // Tap on the quote: scroll to the original message when it is in the list.
  onOpen?: (messageId: string) => void;
};

// The compact quote at the top of a reply: violet left border, @author and the start of the message, "Photo" for a
// picture, "not available" when the server says the reader may not (or can no longer) see it.
export function ReplyQuoteView({ quote, onOpen }: Props) {
  const { t } = useTranslation('ui');
  if (!quote.available) {
    return (
      <View testID="reply-quote" style={styles.quote}>
        <Text variant="body13" color="textSecondary">
          {t('reply.unavailable')}
        </Text>
      </View>
    );
  }
  const body = (
    <>
      <Text variant="label10" color="maybe" numberOfLines={1}>
        {formatHandle(quote.authorHandle)}
      </Text>
      <Text variant="body13" color="textSecondary" numberOfLines={2}>
        {quote.kind === 'photo' ? t('reply.photo') : (quote.snippet ?? '')}
      </Text>
    </>
  );
  if (!onOpen) {
    return (
      <View testID="reply-quote" style={styles.quote}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      testID="reply-quote"
      accessibilityRole="button"
      accessibilityLabel={t('reply.openQuote')}
      onPress={() => onOpen(quote.id)}
      style={styles.quote}
    >
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  quote: {
    gap: 2,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm + 2,
    borderLeftWidth: 3,
    borderLeftColor: colors.going,
    borderRadius: radius.segmented,
    backgroundColor: colors.goingTint,
  },
});
