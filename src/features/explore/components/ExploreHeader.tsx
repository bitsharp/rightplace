import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { useFollowRequestsCount } from '@/features/friends/hooks';
import { colors, radius, spacing } from '@/theme/tokens';

import type { ExploreEvent } from '../domain/types';
import { EventTile } from './EventTile';

type Props = {
  events: ExploreEvent[];
  onOpenEvent: (event: ExploreEvent) => void;
  onOpenPeople: () => void;
};

// Above the grid: the way to people (requests, following, contacts) and the strip of nights.
export function ExploreHeader({ events, onOpenEvent, onOpenPeople }: Props) {
  const { t } = useTranslation('friends');
  return (
    <View style={styles.header}>
      <PeopleRow onPress={onOpenPeople} />
      {events.length > 0 ? <EventStrip events={events} onOpen={onOpenEvent} /> : null}
      <View style={styles.padded}>
        <MonoLabel tone="maybe">{t('explore.venues')}</MonoLabel>
        <Text variant="body13" color="textSecondary">
          {t('explore.venuesHint')}
        </Text>
      </View>
    </View>
  );
}

function PeopleRow({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation('friends');
  const requests = useFollowRequestsCount().data ?? 0;
  return (
    <Pressable accessibilityRole="link" onPress={onPress} style={styles.padded}>
      <Card style={styles.people}>
        <Icon name="contacts" size={22} />
        <View style={styles.peopleText}>
          <Text variant="body15Strong">{t('explore.people')}</Text>
          <Text variant="body13" color="textSecondary" numberOfLines={1}>
            {requests > 0 ? t('explore.requests', { count: requests }) : t('explore.peopleHint')}
          </Text>
        </View>
        {requests > 0 ? <View testID="explore-requests-dot" style={styles.dot} /> : null}
        <Icon name="chevronRight" size={18} color="textSecondary" />
      </Card>
    </Pressable>
  );
}

const STRIP_SHARE = 0.62;

function EventStrip({
  events,
  onOpen,
}: {
  events: ExploreEvent[];
  onOpen: (event: ExploreEvent) => void;
}) {
  const { t } = useTranslation('friends');
  const width = Math.round(useWindowDimensions().width * STRIP_SHARE);
  return (
    <View style={styles.strip}>
      <View style={styles.padded}>
        <MonoLabel tone="going">{t('explore.events')}</MonoLabel>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.stripRow}
      >
        {events.map((event) => (
          <EventTile
            key={`${event.kind}:${event.id}`}
            event={event}
            width={width}
            onOpen={onOpen}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.lg, paddingBottom: spacing.sm },
  padded: { paddingHorizontal: spacing.xl, gap: spacing.xs },
  people: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  peopleText: { flex: 1, gap: 2 },
  dot: { width: 8, height: 8, borderRadius: radius.pill, backgroundColor: colors.badge },
  strip: { gap: spacing.sm },
  stripRow: { paddingHorizontal: spacing.xl, gap: spacing.sm },
});
