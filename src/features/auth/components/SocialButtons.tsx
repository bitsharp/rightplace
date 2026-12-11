import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from 'expo-apple-authentication';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { Text } from '@/components/ui/Text';
import { heights, spacing } from '@/theme/tokens';

import { useSocialSignIn } from '../useSocialSignIn';
import { GoogleLogo } from './GoogleLogo';

// "Continua con Apple/Google": shown only where the native modules exist (older builds keep email only).
// Same onboarding for everyone: nothing from the provider reaches the profile.
export function SocialButtons() {
  const { t } = useTranslation('auth');
  const social = useSocialSignIn();
  if (!social.showGoogle && !social.showApple) return null;
  const busy = social.running !== null;
  return (
    <View style={styles.group}>
      <MonoLabel>{t('social.or')}</MonoLabel>
      {social.showApple ? (
        <View pointerEvents={busy ? 'none' : 'auto'} style={busy && styles.dimmed}>
          <AppleAuthenticationButton
            testID="apple-sign-in"
            buttonType={AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthenticationButtonStyle.WHITE}
            cornerRadius={heights.button / 2}
            style={styles.apple}
            onPress={social.apple}
          />
        </View>
      ) : null}
      {social.showGoogle ? (
        <Button
          label={t('social.google')}
          variant="ghost"
          leading={<GoogleLogo />}
          loading={social.running === 'google'}
          disabled={busy}
          feedback="selection"
          onPress={social.google}
          style={styles.fullWidth}
        />
      ) : null}
      {social.error ? <Text color="error">{t(`errors:auth.${social.error}`)}</Text> : null}
      <Text variant="body12" color="textSecondary" style={styles.legal}>
        {t('social.legal')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { alignItems: 'center', gap: spacing.md },
  apple: { width: '100%', height: heights.button },
  fullWidth: { alignSelf: 'stretch' },
  legal: { textAlign: 'center' },
  dimmed: { opacity: 0.4 },
});
