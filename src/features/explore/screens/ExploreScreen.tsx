import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarInset } from '@/components/app/tabBarInset';
import { TopBar } from '@/components/app/TopBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { Toast } from '@/components/ui/Toast';
import type { Person } from '@/features/friends/api';
import { PeopleSearchField } from '@/features/friends/components/PeopleSearchField';
import { PersonSheet } from '@/features/friends/components/PersonSheet';
import { SearchResults } from '@/features/friends/components/SearchResults';
import { isSearchable } from '@/features/friends/domain/searchQuery';
import { useFollowActions } from '@/features/friends/useFollowActions';
import { usePersonNotice } from '@/features/friends/usePersonNotice';
import { useRefreshOnTabFocus } from '@/features/friends/useRefreshOnTabFocus';
import { useTopBar } from '@/features/posts/useTopBar';
import { TourOverlay } from '@/features/tour/components/TourOverlay';
import { useManualRefresh } from '@/lib/useManualRefresh';
import { colors, spacing } from '@/theme/tokens';

import { ExploreHeader } from '../components/ExploreHeader';
import { VenueGrid } from '../components/VenueGrid';
import { useExploreScreen } from '../useExploreScreen';

// Dec 2026 (Luca): the Friends tab becomes an Instagram-style grid of venues. People are one tap away (search above,
// "People" row for requests, following and contacts).
export function ExploreScreen() {
  const topBar = useTopBar();
  const inset = useTabBarInset();
  useRefreshOnTabFocus();
  const actions = useFollowActions();
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<Person | null>(null);
  const [notice, setNotice] = usePersonNotice();
  const { t } = useTranslation('friends');
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* Stories live in the Feed only (Miro, Dec 2026). */}
      <TopBar {...topBar} stories={undefined} />
      <View style={styles.search}>
        <PeopleSearchField text={text} onChangeText={setText} />
      </View>
      {isSearchable(text) ? (
        <ScrollView
          contentContainerStyle={[styles.results, { paddingBottom: inset }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          <SearchResults text={text} onAction={actions.run} onLongPress={setSelected} />
        </ScrollView>
      ) : (
        <Venues bottomInset={inset} />
      )}
      {notice ? (
        <View style={{ marginBottom: inset }}>
          <Toast tone="success" message={t(`person.${notice}`)} />
        </View>
      ) : null}
      <PersonSheet person={selected} onClose={() => setSelected(null)} onDone={setNotice} />
      <TourOverlay screen="friends" />
    </SafeAreaView>
  );
}

function Venues({ bottomInset }: { bottomInset: number }) {
  const { t } = useTranslation('friends');
  const screen = useExploreScreen();
  const manual = useManualRefresh(screen.refresh);
  const empty = screen.isLoading ? (
    <View />
  ) : (
    <EmptyState message={t(screen.isError ? 'explore.loadError' : 'explore.empty')} />
  );
  return (
    <VenueGrid
      tiles={screen.tiles}
      coverOf={screen.coverOf}
      onOpen={screen.openVenue}
      header={
        <ExploreHeader
          events={screen.events}
          onOpenEvent={screen.openEvent}
          onOpenPeople={screen.openPeople}
        />
      }
      empty={empty}
      refreshing={manual.isRefreshing}
      onRefresh={() => void manual.refresh()}
      bottomInset={bottomInset}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  search: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md },
  results: { paddingHorizontal: spacing.xl, gap: spacing.xl },
});
