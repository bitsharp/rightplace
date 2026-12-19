import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { Toast } from '@/components/ui/Toast';
import { BackHeader } from '@/features/profile/components/BackHeader';
import { colors, spacing } from '@/theme/tokens';

import type { Person } from '../api';
import { ContactsSection } from '../components/ContactsSection';
import { FollowingSection } from '../components/FollowingSection';
import { PeopleSearchField } from '../components/PeopleSearchField';
import { PersonSheet } from '../components/PersonSheet';
import { RequestsSection } from '../components/RequestsSection';
import { SearchResults } from '../components/SearchResults';
import { isSearchable } from '../domain/searchQuery';
import { useFollowing } from '../hooks';
import { useFollowActions } from '../useFollowActions';
import { usePersonNotice } from '../usePersonNotice';
import { useRefreshOnTabFocus } from '../useRefreshOnTabFocus';

// Requests, people I follow and friends from contacts: the former Friends tab, opened from the venue grid (Dec 2026).
export function PeopleScreen() {
  useRefreshOnTabFocus();
  const actions = useFollowActions();
  const [text, setText] = useState('');
  const [selected, setSelected] = useState<Person | null>(null);
  const [notice, setNotice] = usePersonNotice();
  const { t } = useTranslation('friends');
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right', 'bottom']}>
      <View style={styles.header}>
        <BackHeader title={t('explore.people')} fallback="/friends" />
        <PeopleSearchField text={text} onChangeText={setText} />
        <Text variant="body13" color="textSecondary">
          {t('hint')}
        </Text>
        <FollowingCount />
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
      >
        {isSearchable(text) ? (
          <SearchResults text={text} onAction={actions.run} onLongPress={setSelected} />
        ) : (
          <>
            <RequestsSection />
            <FollowingSection onAction={actions.run} onLongPress={setSelected} />
            <ContactsSection onAction={actions.run} onLongPress={setSelected} />
          </>
        )}
      </ScrollView>
      {notice ? <Toast tone="success" message={t(`person.${notice}`)} /> : null}
      <PersonSheet person={selected} onClose={() => setSelected(null)} onDone={setNotice} />
    </SafeAreaView>
  );
}

function FollowingCount() {
  const { t } = useTranslation('friends');
  const following = useFollowing();
  return (
    <Text variant="label11" color="maybe">
      {t('followingCount', { count: following.data?.length ?? 0 })}
    </Text>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { paddingHorizontal: spacing.xl, paddingBottom: spacing.md, gap: spacing.md },
  content: { paddingHorizontal: spacing.xl, paddingBottom: spacing.xxl, gap: spacing.xl },
});
