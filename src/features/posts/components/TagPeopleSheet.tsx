import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { avatarPhotoFor } from '@/features/profile/avatar/avatarPhoto';
import { useAvatarUrls } from '@/features/profile/avatar/hooks';
import { formatHandle } from '@/features/profile/domain/handle';
import { selectionFeedback } from '@/lib/haptics';
import { colors, heights, radius, spacing } from '@/theme/tokens';

import { MAX_TAGS } from '../domain/tags';

export type TaggablePerson = { userId: string; handle: string };

type Props = {
  visible: boolean;
  // The people I follow with an accepted follow: the only ones the server lets me tag.
  people: TaggablePerson[];
  tagged: string[];
  onToggle: (userId: string) => void;
  onClose: () => void;
};

export function TagPeopleSheet({ visible, people, tagged, onToggle, onClose }: Props) {
  const { t } = useTranslation('post');
  return (
    <Sheet visible={visible} onClose={onClose}>
      <View testID="tag-people-sheet" style={styles.body}>
        <Text variant="body16Strong">{t('tags.title')}</Text>
        <Text variant="body13" color="textSecondary">
          {people.length === 0 ? t('tags.empty') : t('tags.hint', { max: MAX_TAGS })}
        </Text>
        <ScrollView style={styles.list}>
          <People people={people} tagged={tagged} onToggle={onToggle} />
        </ScrollView>
        <Button label={t('tags.done')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

function People({ people, tagged, onToggle }: Omit<Props, 'visible' | 'onClose'>) {
  const { t } = useTranslation('post');
  const avatarUrls = useAvatarUrls(people.map((person) => person.userId));
  return people.map((person) => {
    const checked = tagged.includes(person.userId);
    return (
      <Pressable
        key={person.userId}
        accessibilityRole="checkbox"
        accessibilityLabel={t('tags.person', { handle: formatHandle(person.handle) })}
        accessibilityState={{ checked }}
        onPress={() => {
          selectionFeedback();
          onToggle(person.userId);
        }}
        style={styles.row}
      >
        <Avatar
          intent="going"
          size={36}
          initial={person.handle.charAt(0)}
          photo={avatarPhotoFor(avatarUrls, person.userId)}
        />
        <Text variant="body15Strong" style={styles.handle}>
          {formatHandle(person.handle)}
        </Text>
        <View style={[styles.box, checked ? styles.checked : null]}>
          {checked ? <Icon name="check" size={16} color="onAccent" strokeWidth={2.6} /> : null}
        </View>
      </Pressable>
    );
  });
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingHorizontal: spacing.xl },
  list: { maxHeight: 360 },
  row: {
    minHeight: heights.minTapTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  handle: { flex: 1 },
  box: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { backgroundColor: colors.primary, borderColor: colors.primary },
});
