import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/theme/tokens';

import { useSaveBio } from '../bio/useSaveBio';
import { BIO_MAX_LENGTH, BIO_MAX_LINES, bioProblem } from '../domain/bio';

// The optional description of my profile: 150 characters, 4 lines, emoji allowed. Mount it with key={initial}: the
// field starts from the saved text and restarts when it changes.
export function BioEditor({ initial }: { initial: string | null }) {
  const { t } = useTranslation('profile');
  const { t: tErrors } = useTranslation('errors');
  const [text, setText] = useState(initial ?? '');
  const bio = useSaveBio();
  const problem = bioProblem(text);
  return (
    <View style={styles.editor}>
      <TextField
        label={t('bio.label')}
        value={text}
        onChangeText={(next) => {
          bio.reset();
          setText(next);
        }}
        placeholder={t('bio.placeholder')}
        multiline
        error={
          problem ? t(`bio.${problem}`, { max: BIO_MAX_LENGTH, lines: BIO_MAX_LINES }) : undefined
        }
      />
      <Text variant="body13" color="textSecondary">
        {t('bio.counter', { count: [...text.trim()].length, max: BIO_MAX_LENGTH })}
      </Text>
      <Text variant="body13" color="textSecondary">
        {t('bio.hint', { max: BIO_MAX_LENGTH, lines: BIO_MAX_LINES })}
      </Text>
      {bio.error ? (
        <Text variant="body13" color="error">
          {tErrors(`rpc.${bio.error}`)}
        </Text>
      ) : null}
      {bio.saved ? (
        <Text variant="body13" color="maybe">
          {t('bio.saved')}
        </Text>
      ) : null}
      <Button
        label={t('bio.save')}
        disabled={problem !== null || bio.isSaving}
        onPress={() => bio.save(text)}
      />
    </View>
  );
}

const styles = StyleSheet.create({ editor: { gap: spacing.md } });
