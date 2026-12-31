import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { MonoLabel } from '@/components/ui/MonoLabel';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { TextField } from '@/components/ui/TextField';
import { useSession } from '@/features/auth/useSession';
import { onDeclarationSheetDismiss } from '@/features/notifications/prePermission';
import type { Intent } from '@/features/nights/domain/band';
import type { LatLng } from '@/features/profile/domain/coarsen';
import { rpcErrorCodeOf } from '@/lib/rpcError';
import { spacing } from '@/theme/tokens';

import type { SpotAudience } from '../api';
import { hoursOf, NO_HOURS } from '../domain/spotHours';
import { SPOT_NAME_MAX, validateSpotName } from '../domain/spotName';
import { useBannerPicker } from '../banner/hooks';
import { useSpotSubmit } from '../useSpotSubmit';
import { BannerPicker } from './BannerPicker';
import { HoursPicker } from './HoursPicker';

type Props = {
  // The point chosen with the long press; null keeps the sheet closed.
  point: LatLng | null;
  onClose: () => void;
};

// "Serata in questo punto": name + SI/FORSE in one sheet, so long press → name → SI stays within 3 taps (principle 10).
export function SpotSheet({ point, onClose }: Props) {
  return (
    <Sheet visible={point !== null} onClose={onClose} onDismiss={onDeclarationSheetDismiss}>
      {point ? (
        <SpotForm key={`${point.lat}:${point.lng}`} point={point} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}

function SpotForm({ point, onClose }: { point: LatLng; onClose: () => void }) {
  const { t } = useTranslation('spots');
  const spot = useSpotSubmit(onClose);
  const picker = useBannerPicker();
  // Miro, Dec 2026: only enabled profiles open a night to the whole city (the server checks it too).
  const cityAllowed = useSession().profile?.canCreateCitySpots === true;
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  // Friends first: the Miro feedback asked for nights among friends; the city is an explicit choice.
  const [audience, setAudience] = useState<SpotAudience>('friends');
  const [hours, setHours] = useState(NO_HOURS);
  const check = validateSpotName(name);
  const nameError = submitted && check !== 'ok' ? t(`nameError.${check}`) : undefined;
  const serverCode = rpcErrorCodeOf(spot.declareError);

  const choose = (intent: Intent) => {
    setSubmitted(true);
    if (check !== 'ok') return;
    spot.submit({
      point,
      name,
      intent,
      audience: cityAllowed ? audience : 'friends',
      hours: hoursOf(hours),
      bannerUri: picker.uri,
    });
  };

  return (
    <View style={styles.form} accessibilityLabel={t('sheet.a11y')}>
      <MonoLabel tone="maybe">{t('sheet.label')}</MonoLabel>
      <Text variant="display22">{t('sheet.title')}</Text>
      <TextField
        label={t('sheet.nameLabel')}
        placeholder={t('sheet.namePlaceholder')}
        value={name}
        onChangeText={setName}
        maxLength={SPOT_NAME_MAX + 10}
        error={nameError}
        autoCapitalize="sentences"
        returnKeyType="done"
      />
      <HoursPicker value={hours} onChange={setHours} />
      {cityAllowed ? (
        <AudienceChoice value={audience} onChange={setAudience} />
      ) : (
        <Text variant="body12" color="textSecondary">
          {t('sheet.visibilityFriends')}
        </Text>
      )}
      <BannerPicker
        uri={picker.uri}
        failed={picker.failed}
        onPick={() => void picker.pick()}
        onRemove={picker.remove}
      />
      <ErrorLine message={spot.bannerFailed ? t('sheet.bannerFailed') : null} />
      <ErrorLine message={serverCode ? t(`errors:rpc.${serverCode}`) : null} />
      <Button label={t('sheet.going')} loading={spot.pending} onPress={() => choose('going')} />
      <Button
        label={t('sheet.maybe')}
        variant="secondary"
        disabled={spot.pending}
        onPress={() => choose('maybe')}
      />
    </View>
  );
}

function AudienceChoice({
  value,
  onChange,
}: {
  value: SpotAudience;
  onChange: (value: SpotAudience) => void;
}) {
  const { t } = useTranslation('spots');
  return (
    <>
      <SegmentedControl
        options={[
          { value: 'friends', label: t('sheet.audienceFriends'), tone: 'going' },
          { value: 'city', label: t('sheet.audienceCity'), tone: 'maybe' },
        ]}
        value={value}
        onChange={onChange}
      />
      <Text variant="body12" color="textSecondary">
        {value === 'friends' ? t('sheet.visibilityFriends') : t('sheet.visibilityCity')}
      </Text>
    </>
  );
}

function ErrorLine({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <Text variant="body13" color="error">
      {message}
    </Text>
  );
}

const styles = StyleSheet.create({ form: { gap: spacing.lg } });
