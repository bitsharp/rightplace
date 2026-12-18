import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoFrame } from '@/components/app/PhotoFrame';
import { PhotoSourceSheet } from '@/components/app/PhotoSourceSheet';
import { VideoClip } from '@/components/app/VideoClip';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Screen } from '@/components/ui/Screen';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { Toast } from '@/components/ui/Toast';
import { colors, heights, radius, spacing } from '@/theme/tokens';

import { TagPeopleSheet } from '../components/TagPeopleSheet';
import { MAX_CAPTION_LENGTH } from '../domain/caption';
import { formatHandle } from '@/features/profile/domain/handle';
import { useNewPost } from '../useNewPost';

type State = ReturnType<typeof useNewPost>;

export function NewPostScreen() {
  const { t } = useTranslation('post');
  const post = useNewPost();
  return (
    <Screen scroll>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('close')}
          onPress={post.close}
          style={styles.close}
        >
          <Icon name="close" />
        </Pressable>
      </View>
      <MonoLabel tone="going" size="large">
        {t('label')}
      </MonoLabel>
      <Text accessibilityRole="header" variant="display24">
        {t('title')}
      </Text>
      <Body post={post} />
    </Screen>
  );
}

function Body({ post }: { post: State }) {
  const { t } = useTranslation('post');
  if (post.targetFailed) return <Text color="error">{t('loadError')}</Text>;
  if (!post.targetLoaded) return null;
  if (post.target === null) return <NoTarget onBack={post.goToMap} />;
  return <Form post={post} venue={post.target.venueName} />;
}

function NoTarget({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation('post');
  return (
    <View style={styles.form}>
      <Text variant="body16Strong">{t('noTarget.title')}</Text>
      <Text color="textSecondary">{t('noTarget.body')}</Text>
      <Button label={t('noTarget.cta')} variant="ghost" onPress={onBack} />
    </View>
  );
}

function Form({ post, venue }: { post: State; venue: string }) {
  const { t } = useTranslation('post');
  return (
    <View style={styles.form}>
      <View style={styles.prompt}>
        <Icon name="bell" size={26} color="going" />
        <View style={styles.promptTexts}>
          <Text variant="body15Strong">{t('prompt.title')}</Text>
          <Text variant="body13" color="textSecondary">
            {t('venue', { venue })}
          </Text>
        </View>
      </View>
      <PhotoArea post={post} />
      <TextField
        label={t('caption.label')}
        placeholder={t('caption.placeholder')}
        value={post.caption}
        onChangeText={post.setCaption}
        maxLength={MAX_CAPTION_LENGTH}
        multiline
      />
      <Text variant="body12" color="textSecondary">
        {t('caption.counter', { count: post.caption.length, max: MAX_CAPTION_LENGTH })}
      </Text>
      <AudienceChoice post={post} />
      <TagRow post={post} />
      <Text variant="body13" color="textSecondary">
        {t('note')}
      </Text>
      <PublishFooter post={post} />
    </View>
  );
}

// Who sees the post (Miro, Dec 2026): followers only or everyone; starts like the profile.
function AudienceChoice({ post }: { post: State }) {
  const { t } = useTranslation('post');
  return (
    <View style={styles.tagRow}>
      <Text variant="body13Medium" color="textSecondary">
        {t('audience.label')}
      </Text>
      <SegmentedControl
        options={[
          { value: 'followers', label: t('audience.followers'), tone: 'going' },
          { value: 'public', label: t('audience.public'), tone: 'maybe' },
        ]}
        value={post.audience}
        onChange={post.setAudience}
      />
      <Text variant="body12" color="textSecondary">
        {post.audience === 'public' ? t('audience.publicBody') : t('audience.followersBody')}
      </Text>
    </View>
  );
}

// "Tagga amici" (Miro, Dec 2026): the chosen handles, and the button that opens the list of people I follow.
function TagRow({ post }: { post: State }) {
  const { t } = useTranslation('post');
  const handles = post.taggedPeople.map((person) => formatHandle(person.handle));
  return (
    <View style={styles.tagRow}>
      <Button
        label={handles.length > 0 ? t('tags.edit') : t('tags.add')}
        variant="ghost"
        size="md"
        onPress={post.openTagSheet}
      />
      {handles.length > 0 ? (
        <Text variant="body13Medium" color="maybe" style={styles.tagged}>
          {t('tags.selected', { handles: handles.join(' ') })}
        </Text>
      ) : null}
      <TagPeopleSheet
        visible={post.tagSheetOpen}
        people={post.taggable}
        tagged={post.tagged}
        onToggle={post.toggleTag}
        onClose={post.closeTagSheet}
      />
    </View>
  );
}

function PublishFooter({ post }: { post: State }) {
  const { t } = useTranslation('post');
  const { t: tErrors } = useTranslation('errors');
  const { t: tUi } = useTranslation('ui');
  return (
    <>
      {post.errorCode ? (
        <Text variant="body13" color="error">
          {tErrors(`rpc.${post.errorCode}`)}
        </Text>
      ) : null}
      {post.photoFlow.notice ? (
        <Toast tone="info" message={tUi(`photoSource.${post.photoFlow.notice}`)} />
      ) : null}
      {post.videoNotice ? <Toast tone="info" message={tUi(`video.${post.videoNotice}`)} /> : null}
      <Button
        label={t('publish')}
        loading={post.isPublishing}
        disabled={!post.canPublish}
        feedback="confirm"
        onPress={post.publish}
      />
      <PhotoSourceSheet
        visible={post.photoFlow.sheetOpen}
        onPick={post.photoFlow.choose}
        onClose={post.photoFlow.closeSheet}
        onDismiss={post.photoFlow.onSheetDismiss}
      />
    </>
  );
}

function PhotoArea({ post }: { post: State }) {
  const { t } = useTranslation('post');
  if (post.video) return <VideoPreview uri={post.video.uri} onRemove={post.removeVideo} />;
  if (post.photoUri) {
    return (
      <View style={styles.photoBox}>
        <PhotoFrame height={200} uri={post.photoUri} accessibilityLabel={t('photo.preview')} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('photo.remove')}
          onPress={post.removePhoto}
          style={styles.removePhoto}
        >
          <Icon name="close" size={18} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('photo.flip')}
          accessibilityState={{ busy: post.isFlipping }}
          disabled={post.isFlipping}
          onPress={post.flipPhoto}
          style={styles.flipPhoto}
        >
          <Icon name="flip" size={18} />
          <MonoLabel>{t('photo.flipLabel')}</MonoLabel>
        </Pressable>
      </View>
    );
  }
  return (
    <View style={styles.addRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('photo.add')}
        onPress={post.photoFlow.openSheet}
        style={[styles.addPhoto, styles.addTile]}
      >
        <Icon name="camera" size={30} color="textSecondary" />
        <MonoLabel size="medium">{t('photo.add')}</MonoLabel>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('video.add')}
        onPress={post.pickVideo}
        style={[styles.addPhoto, styles.addTile]}
      >
        <Icon name="video" size={30} color="textSecondary" />
        <MonoLabel size="medium">{t('video.add')}</MonoLabel>
      </Pressable>
    </View>
  );
}

// The picked file plays here, muted, before it is cleaned and uploaded on "Pubblica".
function VideoPreview({ uri, onRemove }: { uri: string; onRemove: () => void }) {
  const { t } = useTranslation('post');
  return (
    <View style={styles.photoBox}>
      <VideoClip uri={uri} height={200} playing muted label={t('video.preview')} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('video.remove')}
        onPress={onRemove}
        style={styles.removePhoto}
      >
        <Icon name="close" size={18} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row' },
  close: {
    width: heights.buttonMedium,
    height: heights.buttonMedium,
    borderRadius: heights.buttonMedium / 2,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  form: { gap: spacing.md },
  prompt: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md + 2,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.goingBorder,
    backgroundColor: colors.surface,
  },
  promptTexts: { flex: 1, gap: 3 },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  tagRow: { gap: spacing.sm },
  tagged: { flexShrink: 1 },
  addTile: { flex: 1 },
  addPhoto: {
    height: 200,
    borderRadius: radius.cardLarge,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  photoBox: { borderRadius: radius.cardLarge, overflow: 'hidden' },
  flipPhoto: {
    position: 'absolute',
    bottom: spacing.sm,
    left: spacing.sm,
    minHeight: heights.minTapTarget,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    backgroundColor: colors.backdrop,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  removePhoto: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: heights.minTapTarget,
    height: heights.minTapTarget,
    borderRadius: heights.minTapTarget / 2,
    backgroundColor: colors.backdrop,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
