import { Image } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { openLink } from '@/lib/links/links';
import { colors, radius, spacing } from '@/theme/tokens';

import type { VibeEvent } from './api';

type Props = { event: VibeEvent | null | undefined };

// The type of night and its photo come from Vibe Events: their terms ask to cite the event page, so the whole card
// opens it and says where it comes from. No event: the card is not there at all.
export function VibeEventCard({ event }: Props) {
  const { t } = useTranslation('venue');
  if (!event) return null;
  const tags = [event.category, event.vibe].filter((tag): tag is string => Boolean(tag));
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={t('vibe.open', { title: event.title })}
      onPress={() => void openLink(event.url)}
    >
      <Card style={styles.card}>
        <MonoLabel>{t('vibe.label')}</MonoLabel>
        {event.imageUrl ? (
          <Image
            source={{ uri: event.imageUrl }}
            style={styles.photo}
            contentFit="cover"
            accessibilityLabel={t('vibe.photo', { title: event.title })}
            testID="vibe-photo"
          />
        ) : null}
        {tags.length > 0 ? (
          <View style={styles.tags}>
            {tags.map((tag) => (
              <View key={tag} style={styles.tag}>
                <Text variant="body13Medium" color="maybe">
                  {tag}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        <Text variant="body15Strong">{event.title}</Text>
        {event.date ? (
          <Text variant="body13" color="textSecondary">
            {event.date}
          </Text>
        ) : null}
        <View style={styles.cta}>
          <Icon name="globe" color="going" />
          <Text variant="body13Medium" color="going">
            {t('vibe.cta')}
          </Text>
        </View>
        <Text variant="body13" color="textSecondary">
          {t('vibe.source')}
        </Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  photo: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: radius.button,
    backgroundColor: colors.surface,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: {
    borderWidth: 1,
    borderColor: colors.maybe,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  cta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
