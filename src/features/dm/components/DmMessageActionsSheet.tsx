import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { DeleteMessageConfirm } from '@/components/app/DeleteMessageConfirm';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { formatHandle } from '@/features/profile/domain/handle';
import { copyToClipboard } from '@/lib/links/links';
import { spacing } from '@/theme/tokens';

import type { DmMessage } from '../domain/messages';
import { useBlockDmUser, useReportDm } from '../hooks';

export type DmNotice = 'reported' | 'blocked' | 'deleteFailed';

type Props = {
  message: DmMessage | null;
  handle: string | null;
  onClose: () => void;
  onDone: (notice: DmNotice) => void;
  onReply: (message: DmMessage) => void;
  // Mine only: delete it for both people (after a confirmation).
  onDelete: (message: DmMessage) => void;
};

// Long press on a message: copy (mine too) and, on the other person's, the moderation entry points
// (principle 7): block asks for confirmation, report does not.
export function DmMessageActionsSheet({
  message,
  handle,
  onClose,
  onDone,
  onReply,
  onDelete,
}: Props) {
  return (
    <Sheet visible={message !== null} onClose={onClose}>
      {message ? (
        <Actions
          key={message.id}
          message={message}
          handle={handle}
          onClose={onClose}
          onDone={onDone}
          onReply={onReply}
          onDelete={onDelete}
        />
      ) : null}
    </Sheet>
  );
}

type ActionsProps = Omit<Props, 'message'> & { message: DmMessage };

function Actions({ message, handle, onClose, onDone, onReply, onDelete }: ActionsProps) {
  const [confirming, setConfirming] = useState<'block' | 'delete' | null>(null);
  const finish = (notice: DmNotice) => {
    onClose();
    onDone(notice);
  };
  if (confirming === 'delete') {
    return (
      <DeleteMessageConfirm
        onConfirm={() => {
          onDelete(message);
          onClose();
        }}
        onCancel={onClose}
      />
    );
  }
  if (confirming === 'block') {
    return (
      <BlockConfirm
        message={message}
        handle={handle}
        onClose={onClose}
        onBlocked={() => finish('blocked')}
      />
    );
  }
  return (
    <Choices
      message={message}
      handle={handle}
      onClose={onClose}
      onReported={() => finish('reported')}
      onBlock={() => setConfirming('block')}
      onDelete={() => setConfirming('delete')}
      onReply={onReply}
    />
  );
}

type ChoicesProps = Pick<ActionsProps, 'message' | 'handle' | 'onClose' | 'onReply'> & {
  onReported: () => void;
  onBlock: () => void;
  onDelete: () => void;
};

function Choices({
  message,
  handle,
  onClose,
  onReported,
  onBlock,
  onDelete,
  onReply,
}: ChoicesProps) {
  const { t } = useTranslation('dm');
  const report = useReportDm();
  return (
    <View style={styles.body}>
      <Text variant="display17">
        {message.isMine
          ? t('actions.copyTitle')
          : t('actions.title', { handle: formatHandle(handle ?? '') })}
      </Text>
      <Button
        label={t('actions.reply')}
        variant="ghost"
        onPress={() => {
          onReply(message);
          onClose();
        }}
      />
      <Button
        label={t('actions.copyText')}
        variant="ghost"
        onPress={() => {
          void copyToClipboard(message.text);
          onClose();
        }}
      />
      {message.isMine ? (
        <Button label={t('actions.delete')} variant="ghost" onPress={onDelete} />
      ) : (
        <>
          <Button
            label={t('actions.report')}
            variant="ghost"
            onPress={() => report.mutate(message.id, { onSuccess: onReported })}
          />
          <Button label={t('actions.block')} variant="ghost" onPress={onBlock} />
        </>
      )}
      <Button label={t('actions.cancel')} variant="ghost" onPress={onClose} />
    </View>
  );
}

type BlockProps = Pick<ActionsProps, 'message' | 'handle' | 'onClose'> & { onBlocked: () => void };

function BlockConfirm({ message, handle, onClose, onBlocked }: BlockProps) {
  const { t } = useTranslation('dm');
  const block = useBlockDmUser();
  return (
    <View style={styles.body}>
      <Text variant="display17">
        {t('actions.blockTitle', { handle: formatHandle(handle ?? '') })}
      </Text>
      <Text color="textSecondary">{t('actions.blockBody')}</Text>
      <Button
        label={t('actions.blockConfirm')}
        variant="danger"
        onPress={() => block.mutate(message.senderId, { onSuccess: onBlocked })}
      />
      <Button label={t('actions.cancel')} variant="ghost" onPress={onClose} />
    </View>
  );
}

const styles = StyleSheet.create({ body: { gap: spacing.md } });
