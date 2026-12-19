import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { Icon, type IconName } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { TourAnchor } from '@/features/tour/components/TourAnchor';
import { selectionFeedback } from '@/lib/haptics';
import { colors, heights, radius, spacing } from '@/theme/tokens';

import { tabBarBottom } from './tabBarInset';

// The tab screens (routes). The chat is still one of them, but since Miro Dec 2026 it is opened from the top bar.
export const TAB_NAMES = ['map', 'friends', 'chat', 'feed', 'profile'] as const;
export type TabName = (typeof TAB_NAMES)[number];

// What the bar shows: the "+" (new post) sits in the middle, where the chat used to be.
export const BAR_TABS = ['map', 'friends', 'feed', 'profile'] as const satisfies readonly TabName[];
const POST_AFTER = 2;

export function isTabName(name: string): name is TabName {
  return TAB_NAMES.some((tab) => tab === name);
}

// The last tab is my avatar: the photo only when the server signed one for me, else the handle's initial.
export type TabBarMe = { initial: string; photo?: AvatarPhoto };

type Props = {
  active: TabName;
  onSelect: (name: TabName) => void;
  me?: TabBarMe;
  // Pending items per tab (e.g. follow requests on "friends"); 0 or missing shows nothing.
  badges?: Partial<Record<TabName, number>>;
  // The "+" in the middle: tell the night (photo, video or text). Missing hides it.
  onPost?: () => void;
  // The guided tour points at the "+" once posting is possible (after declaring a night).
  postHighlight?: boolean;
};

// The "friends" route now shows the venue grid (Dec 2026): it keeps its name (links, pushes); its icon is a magnifier, like Instagram Explore.
export const TAB_ICONS: Record<TabName, IconName> = {
  map: 'map',
  friends: 'search',
  chat: 'chat',
  feed: 'feed',
  profile: 'profile',
};

const MAX_BADGE = 9;
const BADGE_SIZE = 18;
const ICON_SIZE = 26;
const AVATAR_SIZE = 28;
const RING_PADDING = 2;

// Pressable is the one accessible element: the pending count is read as part of its label.
const tabLabel = (name: string, badge: string, count: number) =>
  count > 0 ? `${name}, ${badge}` : name;

function TabBadge({ name, count }: { name: TabName; count: number }) {
  const { t } = useTranslation('common');
  return (
    <View
      testID={`tab-badge-${name}`}
      accessibilityLabel={t('tabBadge', { count })}
      style={styles.badge}
    >
      <Text variant="label10" color="text" style={styles.badgeText}>
        {count > MAX_BADGE ? `${MAX_BADGE}+` : String(count)}
      </Text>
    </View>
  );
}

function TabGlyph({ name, selected, me }: { name: TabName; selected: boolean; me?: TabBarMe }) {
  if (name === 'profile' && me) {
    return (
      <View
        testID="tab-avatar-ring"
        style={[styles.ring, { borderColor: selected ? colors.primary : 'transparent' }]}
      >
        <Avatar intent="neutral" initial={me.initial} photo={me.photo} size={AVATAR_SIZE} />
      </View>
    );
  }
  return <Icon name={TAB_ICONS[name]} size={ICON_SIZE} color={selected ? 'primary' : 'text'} />;
}

type TabItemProps = {
  name: TabName;
  selected: boolean;
  count: number;
  me?: TabBarMe;
  onSelect: (name: TabName) => void;
};

function TabItem({ name, selected, count, me, onSelect }: TabItemProps) {
  const { t } = useTranslation('common');
  const select = () => {
    if (!selected) selectionFeedback();
    onSelect(name);
  };
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={tabLabel(t(`tabs.${name}`), t('tabBadge', { count }), count)}
      accessibilityState={{ selected }}
      onPress={select}
      style={styles.item}
    >
      <View testID={`tab-pill-${name}`} style={[styles.pill, selected && styles.pillActive]}>
        <TabGlyph name={name} selected={selected} me={me} />
        {count > 0 ? <TabBadge name={name} count={count} /> : null}
      </View>
    </Pressable>
  );
}

const POST_SIZE = 44;

function PostButton({ onPost, highlight }: { onPost: () => void; highlight: boolean }) {
  const { t } = useTranslation('common');
  const press = () => {
    selectionFeedback();
    onPost();
  };
  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('tabs.post')}
      onPress={press}
      style={styles.postTarget}
    >
      <View testID="tab-post-circle" style={styles.post}>
        <Icon name="plus" size={ICON_SIZE} color="onAccent" strokeWidth={2.4} />
      </View>
    </Pressable>
  );
  return (
    <View style={styles.item}>
      {highlight ? <TourAnchor id="topbar.plus">{button}</TourAnchor> : button}
    </View>
  );
}

// Floating pill (Instagram style): detached from the edges, icons only. It is absolutely positioned, so the
// screens fill the whole area and reserve their own bottom space with useTabBarInset().
export function TabBar({ active, onSelect, me, badges, onPost, postHighlight = false }: Props) {
  const { bottom } = useSafeAreaInsets();
  const tab = (name: TabName) => (
    <TabItem
      key={name}
      name={name}
      selected={name === active}
      count={badges?.[name] ?? 0}
      me={me}
      onSelect={onSelect}
    />
  );
  return (
    <View
      testID="tab-bar-dock"
      accessibilityRole="tablist"
      pointerEvents="box-none"
      style={[styles.dock, { bottom: tabBarBottom(bottom) }]}
    >
      <View testID="tab-bar" style={styles.bar}>
        {BAR_TABS.slice(0, POST_AFTER).map(tab)}
        {onPost ? <PostButton onPost={onPost} highlight={postHighlight} /> : null}
        {BAR_TABS.slice(POST_AFTER).map(tab)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: spacing.lg, right: spacing.lg },
  bar: {
    height: heights.tabBar,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.tabBar,
    shadowColor: colors.background,
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  item: {
    flex: 1,
    minHeight: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Anchor of the badge: nothing up to the bar may clip it, so overflow is explicitly visible.
  pill: {
    minWidth: 56,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'visible',
  },
  pillActive: { backgroundColor: colors.tabActive },
  postTarget: {
    minWidth: heights.minTapTarget,
    minHeight: heights.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  post: {
    width: POST_SIZE,
    height: POST_SIZE,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  ring: {
    padding: RING_PADDING,
    borderWidth: 2,
    borderRadius: radius.pill,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 6,
    minWidth: BADGE_SIZE,
    height: BADGE_SIZE,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.badge,
  },
  badgeText: { letterSpacing: 0, lineHeight: BADGE_SIZE - 2, textAlign: 'center' },
});
