import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import type { Intent } from '@/features/nights/domain/band';
import { requestPrePermissionNow } from '@/features/notifications/prePermission';
import { heights, spacing } from '@/theme/tokens';

import type { DeclarationState, DeclarationTarget } from '../domain/declarationState';
import { ConfirmInline, ErrorLine } from './DeclarationControls';
import { useDeclarationActions } from './useDeclarationActions';

type Props = {
  target: DeclarationTarget;
  venue: { id: string; name: string };
  state: DeclarationState;
  // The sheet keeps what the buttons do not show: expiry, "Chiedi all'AI", "Rimuovi la mia icona".
  onOpenOptions: () => void;
};

const noop = () => undefined;

const OTHER: Record<Intent, Intent> = { going: 'maybe', maybe: 'going' };

type Chosen = Extract<DeclarationState, { kind: 'here' }>;
type ChoiceProps = {
  state: Exclude<DeclarationState, Chosen>;
  busy: boolean;
  onChoose: (intent: Intent) => void;
};

// Not declared yet: "Ci vado" filled violet, "Forse" an outline (Serata.dc.html). Elsewhere: same, replacing.
function Choice({ state, busy, onChoose }: ChoiceProps) {
  const { t } = useTranslation('venue');
  const suffix = state.kind === 'elsewhere' ? 'Here' : '';
  return (
    <>
      {state.kind === 'elsewhere' ? (
        <Text variant="body13" color="textSecondary">
          {t('declare.replaces', { venue: state.venueName })}
        </Text>
      ) : null}
      <Button
        label={t(`declare.going${suffix}`)}
        disabled={busy}
        onPress={() => onChoose('going')}
      />
      <Button
        label={t(`declare.maybe${suffix}`)}
        variant="secondary"
        disabled={busy}
        onPress={() => onChoose('maybe')}
      />
    </>
  );
}

type DeclaredProps = {
  state: Chosen;
  busy: boolean;
  confirming: boolean;
  onChoose: (intent: Intent) => void;
  onCancel: () => void;
};

// Declared: what I said, and two small buttons to change my mind (the other intention, or "Annulla").
function Declared({ state, busy, confirming, onChoose, onCancel }: DeclaredProps) {
  const { t } = useTranslation('venue');
  const other = OTHER[state.intent];
  return (
    <>
      <Text variant="label11" color={state.intent === 'going' ? 'going' : 'maybe'}>
        {t(`ctaStatus.${state.intent}`)}
      </Text>
      {confirming ? null : (
        <View style={styles.row}>
          <Button
            label={t(`declare.${other}`)}
            variant="secondary"
            size="md"
            disabled={busy}
            onPress={() => onChoose(other)}
            style={styles.flex}
          />
          <Button
            label={t('declare.cancel')}
            variant="ghost"
            size="md"
            disabled={busy}
            onPress={onCancel}
            style={styles.flex}
          />
        </View>
      )}
    </>
  );
}

// One tap declares (principle 10), no sheet in between.
export function VenueDeclareActions({ target, venue, state, onOpenOptions }: Props) {
  const { t } = useTranslation('venue');
  const actions = useDeclarationActions({
    target,
    venue,
    state,
    onClose: noop,
    afterDeclare: requestPrePermissionNow,
  });
  return (
    <View style={styles.block}>
      {state.kind === 'here' ? (
        <Declared
          state={state}
          busy={actions.busy}
          confirming={actions.confirming !== null}
          onChoose={actions.choose}
          onCancel={() => actions.ask('cancel')}
        />
      ) : (
        <Choice state={state} busy={actions.busy} onChoose={actions.choose} />
      )}
      {actions.confirming ? (
        <ConfirmInline
          kind={actions.confirming}
          onYes={actions.confirm}
          onNo={actions.dismissConfirm}
        />
      ) : null}
      <ErrorLine code={actions.errorCode} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('declare.more')}
        onPress={onOpenOptions}
        style={styles.more}
      >
        <Text variant="body13" color="textSecondary" style={styles.underline}>
          {t('declare.more')}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  flex: { flex: 1 },
  more: { minHeight: heights.minTapTarget, alignItems: 'center', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
