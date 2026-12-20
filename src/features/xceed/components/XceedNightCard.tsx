import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import type { ExternalEvent } from '@/features/explore/domain/types';
import { openLink } from '@/lib/links/links';
import { colors, heights, radius, spacing } from '@/theme/tokens';

import { xceedTimes } from '../domain/nights';

type Props = { event: ExternalEvent | null | undefined; timeZone: string };

// The night at this venue as Xceed lists it (Luca, Dec 20): music, times, line-up, a few lines of description and
// the link to Xceed. Third-party data, said so on the card; never "SPONSORIZZATA" (principle 9).
export function XceedNightCard({ event, timeZone }: Props) {
  const { t, i18n } = useTranslation('venue');
  if (!event) return null;
  return (
    <Card style={styles.card}>
      <MonoLabel>{t('xceed.label')}</MonoLabel>
      <Text variant="body15Strong">{event.title}</Text>
      <Text variant="body13" color="textSecondary">
        {t('xceed.times', { times: xceedTimes(event, i18n.language, timeZone) })}
      </Text>
      {event.genres.length > 0 ? (
        <View style={styles.tags} accessibilityLabel={t('xceed.genres')}>
          {event.genres.map((genre) => (
            <View key={genre} style={styles.tag}>
              <Text variant="body13Medium" color="maybe">
                {genre}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {event.lineup.length > 0 ? (
        <Text variant="body13">{t('xceed.lineup', { names: event.lineup.join(', ') })}</Text>
      ) : null}
      {event.about ? (
        <Text variant="body13" color="textSecondary" numberOfLines={4}>
          {event.about}
        </Text>
      ) : null}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={t('xceed.open', { title: event.title })}
        onPress={() => void openLink(event.url)}
        style={styles.cta}
      >
        <Icon name="globe" color="going" />
        <Text variant="body13Medium" color="going">
          {t('xceed.cta')}
        </Text>
      </Pressable>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  tag: {
    borderWidth: 1,
    borderColor: colors.maybe,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: heights.minTapTarget,
  },
});
