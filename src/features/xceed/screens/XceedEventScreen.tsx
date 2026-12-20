import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyState } from '@/components/ui/EmptyState';
import { BackHeader } from '@/features/profile/components/BackHeader';
import { VenueCoverPhoto } from '@/features/venue/components/VenueCoverPhoto';
import { colors, spacing } from '@/theme/tokens';

import { XceedNightCard } from '../components/XceedNightCard';
import { useXceedNight } from '../hooks';

const deviceTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

// An Xceed night whose venue is not in our catalogue (Luca, Dec 20): the same poster and details as in a venue page.
export function XceedEventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation('venue');
  const { event, isLoading } = useXceedNight(typeof id === 'string' ? id : '');
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.pad}>
        <BackHeader title={event?.venueName ?? t('xceed.title')} fallback="/map" />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {event ? (
          <>
            <VenueCoverPhoto
              photoUrl={null}
              kind="club"
              poster={event.imageUrl ? { uri: event.imageUrl, title: event.title } : null}
            />
            <View style={styles.pad}>
              <XceedNightCard event={event} timeZone={deviceTimeZone()} />
            </View>
          </>
        ) : isLoading ? null : (
          <View style={styles.pad}>
            <EmptyState message={t('xceed.missing')} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingBottom: spacing.xl, gap: spacing.lg },
  pad: { paddingHorizontal: spacing.xl },
});
