import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar, type AvatarIntent, type AvatarPhoto } from '@/components/ui/Avatar';
import { Icon } from '@/components/ui/Icon';
import { Text } from '@/components/ui/Text';
import { formatHandle } from '@/features/profile/domain/handle';
import { colors, heights, spacing } from '@/theme/tokens';

import { STORY_RING_SIZE, StoryAvatar } from './StoryAvatar';

// Wider than the ring so handles like "demo.milano2" stay readable before the ellipsis.
const STORY_WIDTH = STORY_RING_SIZE + 16;

export type Story = {
  id: string;
  handle: string;
  initial: string;
  tone: AvatarIntent;
  mine?: boolean;
  // Local only (see the seen-stories store): false = something new to watch.
  seen?: boolean;
  // Signed profile photo, only when I may see it; otherwise the initial.
  photo?: AvatarPhoto;
};

type Props = {
  handle: string;
  // My own signed photo (visible to me by definition); the initial otherwise.
  myPhoto?: AvatarPhoto;
  hasNews: boolean;
  // Unread night chats and direct messages: the chat moved from the tab bar to the top (Miro, Dec 2026).
  chatUnread: number;
  // Only the Feed shows the stories strip (Miro, Dec 2026): the other tabs leave it out.
  stories?: Story[];
  onOpenChat: () => void;
  onOpenProfile: () => void;
  onOpenNews: () => void;
  onOpenFeedback: () => void;
  onOpenStory: (id: string) => void;
};

export function TopBar({
  handle,
  myPhoto,
  hasNews,
  chatUnread,
  stories,
  onOpenChat,
  onOpenProfile,
  onOpenNews,
  onOpenFeedback,
  onOpenStory,
}: Props) {
  const { t } = useTranslation('ui');
  return (
    <View>
      <View style={styles.row}>
        {/* Miro, Dec 2026: feedback on the left (where the "+" was), chat on the right next to the heart. */}
        <View style={[styles.side, styles.left]}>
          <FeedbackButton onPress={onOpenFeedback} />
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('topBar.profile')}
          onPress={onOpenProfile}
          style={styles.handle}
        >
          <Avatar
            intent="neutral"
            initial={handle.charAt(0)}
            size={24}
            photo={myPhoto}
            enlarge="longPress"
            onPress={onOpenProfile}
          />
          {/* Narrow Androids with a large system font pushed the heart off screen: the handle gives way instead. */}
          <Text
            variant="display17"
            numberOfLines={1}
            ellipsizeMode="tail"
            maxFontSizeMultiplier={HANDLE_MAX_FONT_SCALE}
            style={styles.handleText}
          >
            {formatHandle(handle)}
          </Text>
          <Icon name="chevronDown" size={12} strokeWidth={2.6} />
        </Pressable>
        <View testID="topbar-right" style={styles.right}>
          <ChatButton unread={chatUnread} onPress={onOpenChat} />
          <NewsButton hasNews={hasNews} onPress={onOpenNews} />
        </View>
      </View>
      {stories ? <StoryStrip stories={stories} onOpenStory={onOpenStory} /> : null}
    </View>
  );
}

const HANDLE_MAX_FONT_SCALE = 1.2;

// Testers asked for bigger icons (Miro, Dec 2026).
const SIDE_ICON_SIZE = 30;

// Always visible, same size and tap target as the heart: feedback is about the page being looked at.
function FeedbackButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation('ui');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('topBar.feedback')}
      onPress={onPress}
      style={[styles.side, styles.feedbackLeft]}
    >
      <Icon name="feedback" size={SIDE_ICON_SIZE} />
    </Pressable>
  );
}

const MAX_BADGE = 9;

// The chats (nights and direct messages), with the unread count that used to sit on the tab.
function ChatButton({ unread, onPress }: { unread: number; onPress: () => void }) {
  const { t } = useTranslation('ui');
  const label = unread > 0 ? t('topBar.chatUnread', { count: unread }) : t('topBar.chat');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('topBar.chat')}
      accessibilityHint={unread > 0 ? label : undefined}
      onPress={onPress}
      style={[styles.side, styles.chat]}
    >
      <Icon name="chat" size={SIDE_ICON_SIZE} />
      {unread > 0 ? (
        <View testID="chat-badge" style={styles.badge}>
          <Text variant="label10" color="text" style={styles.badgeText}>
            {unread > MAX_BADGE ? `${MAX_BADGE}+` : String(unread)}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

function NewsButton({ hasNews, onPress }: { hasNews: boolean; onPress: () => void }) {
  const { t } = useTranslation('ui');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('topBar.news')}
      onPress={onPress}
      style={[styles.side, styles.news]}
    >
      <Icon name="heart" size={SIDE_ICON_SIZE} />
      {hasNews ? <View testID="news-dot" style={styles.dot} /> : null}
    </Pressable>
  );
}

function StoryStrip({
  stories,
  onOpenStory,
}: {
  stories: Story[];
  onOpenStory: Props['onOpenStory'];
}) {
  const { t } = useTranslation('ui');
  return (
    <ScrollView
      testID="story-strip"
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.stories}
    >
      {stories.map((story) => (
        <Pressable
          key={story.id}
          accessibilityRole="button"
          accessibilityLabel={
            story.mine
              ? t('topBar.myStoryA11y')
              : t('topBar.storyA11y', { handle: formatHandle(story.handle) })
          }
          onPress={() => onOpenStory(story.id)}
          style={styles.story}
        >
          <StoryAvatar
            initial={story.initial}
            tone={story.tone}
            seen={story.seen === true}
            photo={story.photo}
            onPress={() => onOpenStory(story.id)}
          />
          <Text
            variant="body11Medium"
            color="textSecondary"
            numberOfLines={1}
            ellipsizeMode="tail"
            style={styles.storyName}
          >
            {story.mine ? t('topBar.myStory') : story.handle.replace(/^@/, '')}
          </Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    height: heights.minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
  },
  side: { width: heights.minTapTarget, height: heights.minTapTarget, justifyContent: 'center' },
  // As wide as the right group, so the handle stays centred.
  left: { width: heights.minTapTarget * 2, flexShrink: 0 },
  right: { flexDirection: 'row', alignItems: 'center', flexShrink: 0 },
  feedbackLeft: { alignItems: 'flex-start' },
  chat: { alignItems: 'center' },
  badge: {
    position: 'absolute',
    top: 2,
    right: 0,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.badge,
  },
  badgeText: { letterSpacing: 0, lineHeight: 16, textAlign: 'center' },
  news: { alignItems: 'flex-end' },
  handle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: heights.minTapTarget,
    flexShrink: 1,
    minWidth: 0,
  },
  handleText: { flexShrink: 1 },
  dot: {
    position: 'absolute',
    right: -1,
    top: 6,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.background,
  },
  stories: {
    gap: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm + 2,
    paddingBottom: spacing.md,
  },
  story: { width: STORY_WIDTH, alignItems: 'center', gap: 5 },
  storyName: { width: STORY_WIDTH, textAlign: 'center' },
});
