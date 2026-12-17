import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, type AvatarPhoto } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { selectionFeedback } from '@/lib/haptics';
import { colors, heights, radius, spacing } from '@/theme/tokens';

import { tabBarBottom } from './tabBarInset';

export const TAB_NAMES = ['map', 'friends', 'chat', 'feed', 'profile'] as const;
export type TabName = (typeof TAB_NAMES)[number];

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
  // The "+" in the middle of the bar: starts a new night (Miro, Dec 2026). Missing hides the button.
  onCreate?: () => void;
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
  return <Icon name={name} size={ICON_SIZE} color={selected ? 'primary' : 'text'} />;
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

const CREATE_SIZE = 44;
// The "+" sits between the second and the third tab, the middle of the six items.
const CREATE_AFTER = 2;

function CreateButton({ onCreate }: { onCreate: () => void }) {
  const { t } = useTranslation('common');
  const create = () => {
    selectionFeedback();
    onCreate();
  };
  return (
    <Pressable
      testID="tab-create"
      accessibilityRole="button"
      accessibilityLabel={t('tabs.create')}
      onPress={create}
      style={styles.item}
    >
      <View testID="tab-create-circle" style={styles.create}>
        <Icon name="plus" size={ICON_SIZE} color="text" />
      </View>
    </Pressable>
  );
}

// Floating pill (Instagram style): detached from the edges, icons only. It is absolutely positioned, so the
// screens fill the whole area and reserve their own bottom space with useTabBarInset().
export function TabBar({ active, onSelect, me, badges, onCreate }: Props) {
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
        {TAB_NAMES.slice(0, CREATE_AFTER).map(tab)}
        {onCreate ? <CreateButton onCreate={onCreate} /> : null}
        {TAB_NAMES.slice(CREATE_AFTER).map(tab)}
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
  create: {
    width: CREATE_SIZE,
    height: CREATE_SIZE,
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
