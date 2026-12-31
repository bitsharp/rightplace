import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { StepPicker } from '@/features/creator/components/StepPicker';
import { spacing } from '@/theme/tokens';

import {
  addEnd,
  addStart,
  clockOf,
  removeEnd,
  removeStart,
  shiftEnd,
  shiftStart,
  STEP_MINUTES,
  type HoursDraft,
} from '../domain/spotHours';

type Props = { value: HoursDraft; onChange: (value: HoursDraft) => void };

// Optional start and end (Luca, Dec 2026): closed until asked for, so the 3-tap check-in stays (principle 10).
export function HoursPicker({ value, onChange }: Props) {
  const { t } = useTranslation('spots');
  return (
    <View style={styles.box}>
      <Text variant="body13Medium" color="textSecondary">
        {t('sheet.hoursLabel')}
      </Text>
      <HourField
        kind="start"
        minute={value.start}
        onAdd={() => onChange(addStart(value, new Date()))}
        onRemove={() => onChange(removeStart(value))}
        onShift={(minutes) => onChange(shiftStart(value, minutes, new Date()))}
      />
      <HourField
        kind="end"
        minute={value.end}
        onAdd={() => onChange(addEnd(value, new Date()))}
        onRemove={() => onChange(removeEnd(value))}
        onShift={(minutes) => onChange(shiftEnd(value, minutes, new Date()))}
      />
    </View>
  );
}

type FieldProps = {
  kind: 'start' | 'end';
  minute: number | null;
  onAdd: () => void;
  onRemove: () => void;
  onShift: (minutes: number) => void;
};

function HourField({ kind, minute, onAdd, onRemove, onShift }: FieldProps) {
  const { t } = useTranslation('spots');
  if (minute === null)
    return <Button label={t(`sheet.${kind}.add`)} variant="secondary" size="md" onPress={onAdd} />;
  return (
    <View style={styles.row}>
      <View style={styles.picker}>
        <StepPicker
          label={t(`sheet.${kind}.label`)}
          valueLabel={clockOf(minute)}
          previousLabel={t(`sheet.${kind}.earlier`)}
          nextLabel={t(`sheet.${kind}.later`)}
          onPrevious={() => onShift(-STEP_MINUTES)}
          onNext={() => onShift(STEP_MINUTES)}
        />
      </View>
      <Button
        label={t('sheet.hoursRemove')}
        accessibilityLabel={t(`sheet.${kind}.remove`)}
        variant="ghost"
        size="md"
        onPress={onRemove}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm },
  picker: { flex: 1 },
});
