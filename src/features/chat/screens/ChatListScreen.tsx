import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTabBarInset } from '@/components/app/tabBarInset';
import { TopBar } from '@/components/app/TopBar';
import { EmptyState } from '@/components/ui/EmptyState';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Text } from '@/components/ui/Text';
import { DmFriendSearch } from '@/features/dm/components/DmFriendSearch';
import { DmInbox } from '@/features/dm/components/DmInbox';
import { useTopBar } from '@/features/posts/useTopBar';
import { TourAnchor } from '@/features/tour/components/TourAnchor';
import { TourOverlay } from '@/features/tour/components/TourOverlay';
import { colors, spacing } from '@/theme/tokens';

import { useDmUnreadCount } from '@/features/dm/hooks';
import { useUnreadRoomIds } from '@/features/notifications/hooks';

import { RoomRow } from '../components/RoomRow';
import { useMyChatRooms } from '../hooks';

type Section = 'nights' | 'messages';

export function ChatListScreen() {
  const { t } = useTranslation('chat');
  const topBar = useTopBar();
  const inset = useTabBarInset();
  const [section, setSection] = useState<Section>('nights');
  const [searching, setSearching] = useState(false);
  return (
    <SafeAreaView style={styles.screen} edges={['top', 'left', 'right']}>
      {/* Stories live in the Feed only (Miro, Dec 2026). */}
      <TopBar {...topBar} stories={undefined} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingBottom: inset }]}
      >
        <Text accessibilityRole="header" variant="display22">
          {t('title')}
        </Text>
        <DmFriendSearch onActiveChange={setSearching} />
        {searching ? null : <ChatSections section={section} onSectionChange={setSection} />}
      </ScrollView>
      <TourOverlay screen="chat" />
    </SafeAreaView>
  );
}

type SectionsProps = { section: Section; onSectionChange: (section: Section) => void };

function ChatSections({ section, onSectionChange }: SectionsProps) {
  const { t } = useTranslation('chat');
  const { t: tDm } = useTranslation('dm');
  const router = useRouter();
  const rooms = useMyChatRooms();
  const unreadRooms = useUnreadRoomIds();
  const unreadDms = useDmUnreadCount();
  const withCount = (label: string, count: number) =>
    count > 0 ? tDm('tabs.withUnread', { label, count }) : label;
  return (
    <>
      <TourAnchor id="chat.night">
        <SegmentedControl
          options={[
            {
              value: 'nights',
              label: withCount(tDm('tabs.nights'), unreadRooms.size),
              tone: 'going',
            },
            {
              value: 'messages',
              label: withCount(tDm('tabs.messages'), unreadDms),
              tone: 'going',
            },
          ]}
          value={section}
          onChange={onSectionChange}
        />
      </TourAnchor>
      {section === 'messages' ? <DmInbox /> : null}
      {section === 'nights' && rooms.isError ? <EmptyState message={t('list.loadError')} /> : null}
      {section === 'nights' && rooms.data?.length === 0 ? (
        <EmptyState message={t('list.empty')} />
      ) : null}
      {section === 'nights'
        ? rooms.data?.map((room) => (
            <RoomRow
              key={room.roomId}
              room={room}
              unread={unreadRooms.has(room.roomId)}
              onPress={(roomId) =>
                router.push({ pathname: '/night/[id]/chat', params: { id: roomId } })
              }
            />
          ))
        : null}
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.md },
});
