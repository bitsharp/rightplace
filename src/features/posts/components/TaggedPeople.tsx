import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProfileLink } from '@/components/ui/ProfileLink';
import { Text } from '@/components/ui/Text';
import { formatHandle } from '@/features/profile/domain/handle';
import { spacing } from '@/theme/tokens';

import type { PostTag } from '../api';

type Props = { tags: PostTag[] | undefined; onOpen: (handle: string) => void };

// "Con @volpe.viola @gatto.blu" under a post or a story: only the tags the server let me see.
export function TaggedPeople({ tags, onOpen }: Props) {
  const { t } = useTranslation('feed');
  if (!tags || tags.length === 0) return null;
  return (
    <View
      testID="tagged-people"
      accessibilityLabel={t('tags.a11y', {
        handles: tags.map((tag) => formatHandle(tag.handle)).join(', '),
      })}
      style={styles.row}
    >
      <Text variant="body13" color="textSecondary">
        {t('tags.with')}
      </Text>
      {tags.map((tag) => (
        <ProfileLink key={tag.userId} handle={tag.handle} onPress={() => onOpen(tag.handle)}>
          <Text variant="body13Medium" color="maybe">
            {formatHandle(tag.handle)}
          </Text>
        </ProfileLink>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
});
