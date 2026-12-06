import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { Button, type ButtonVariant } from '@/components/ui/Button';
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

// Filled violet = "Ci vado", filled cyan = "Forse"; the other one stays an outline (Serata.dc.html).
function variantFor(intent: Intent, state: DeclarationState): ButtonVariant {
  if (state.kind === 'here' && state.intent === intent)
    return intent === 'going' ? 'primary' : 'creator';
  if (state.kind === 'here') return 'secondary';
  return intent === 'going' ? 'primary' : 'secondary';
}

// One tap declares (principle 10). Once declared, the chosen button is the selected one, the other changes
// the intention and "Annulla" asks for a light confirmation (no sheet in between).
export function VenueDeclareActions({ target, venue, state, onOpenOptions }: Props) {
  const { t } = useTranslation('venue');
  const actions = useDeclarationActions({
    target,
    venue,
    state,
    onClose: noop,
    afterDeclare: requestPrePermissionNow,
  });
  const suffix = state.kind === 'elsewhere' ? 'Here' : '';
  const press = (intent: Intent) => () => {
    if (state.kind === 'here' && state.intent === intent) return;
    actions.choose(intent);
  };
  const button = (intent: Intent) => (
    <Button
      label={t(`declare.${intent}${suffix}`)}
      variant={variantFor(intent, state)}
      selected={state.kind === 'here' && state.intent === intent}
      disabled={actions.busy}
      onPress={press(intent)}
      feedback="selection"
    />
  );
  return (
    <View style={styles.block}>
      {state.kind === 'elsewhere' ? (
        <Text variant="body13" color="textSecondary">
          {t('declare.replaces', { venue: state.venueName })}
        </Text>
      ) : null}
      {button('going')}
      {button('maybe')}
      {state.kind === 'here' && actions.confirming === null ? (
        <Button
          label={t('declare.cancel')}
          variant="ghost"
          size="md"
          disabled={actions.busy}
          onPress={() => actions.ask('cancel')}
        />
      ) : null}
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
  more: { minHeight: heights.minTapTarget, alignItems: 'center', justifyContent: 'center' },
  underline: { textDecorationLine: 'underline' },
});
