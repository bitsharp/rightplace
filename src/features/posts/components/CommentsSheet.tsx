import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { Text } from '@/components/ui/Text';
import { Toast } from '@/components/ui/Toast';
import { useOpenProfile, type ProfileTarget } from '@/features/profile/useOpenProfile';
import { rpcErrorCodeOf } from '@/lib/rpcError';
import { useAfterModalDismiss } from '@/lib/useAfterModalDismiss';
import { spacing } from '@/theme/tokens';

import { replyTargetOf, type ReplyTarget } from '../domain/comments';
import type { PostComment } from '../domain/types';
import { CommentActions, type CommentNotice } from './CommentActions';
import { CommentComposer } from './CommentComposer';
import { CommentLikersView } from './CommentLikersView';
import { CommentList } from './CommentList';

const NOTICE_MS = 3000;

type Props = {
  postId: string | null;
  onClose: () => void;
  // A comment to scroll to and mark (opened from "Novità"); older pages load until it is found.
  highlightId?: string | null;
};

export function CommentsSheet({ postId, onClose, highlightId = null }: Props) {
  const openProfile = useOpenProfile();
  // Same rule as the link sheet: on iOS the navigation runs only once the Modal is gone.
  const deferred = useAfterModalDismiss<ProfileTarget>(openProfile);
  const openAuthor = (target: ProfileTarget) => {
    deferred.request(target);
    onClose();
  };
  return (
    <Sheet visible={postId !== null} onClose={onClose} onDismiss={deferred.onDismiss}>
      {postId ? (
        <CommentsBody
          key={postId}
          postId={postId}
          highlightId={highlightId}
          onClose={onClose}
          onOpenAuthor={openAuthor}
        />
      ) : null}
    </Sheet>
  );
}

// One Modal only: the long-press actions and the list of likers replace the list inside the same sheet (a second Modal
// opened over a closing one is unreliable on iOS).
type BodyProps = {
  postId: string;
  highlightId: string | null;
  onClose: () => void;
  onOpenAuthor: (target: ProfileTarget) => void;
};

type Notice = { kind: 'done'; notice: CommentNotice } | { kind: 'error'; code: string };

function CommentsBody({ postId, highlightId, onClose, onOpenAuthor }: BodyProps) {
  const { t } = useTranslation('feed');
  const { t: tErrors } = useTranslation('errors');
  const [selected, setSelected] = useState<PostComment | null>(null);
  const [likersOf, setLikersOf] = useState<PostComment | null>(null);
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  if (selected) {
    return (
      <CommentActions
        comment={selected}
        postId={postId}
        onBack={() => setSelected(null)}
        onDone={(done) => {
          setSelected(null);
          setNotice({ kind: 'done', notice: done });
        }}
      />
    );
  }
  if (likersOf) {
    return (
      <CommentLikersView
        commentId={likersOf.id}
        onBack={() => setLikersOf(null)}
        onOpenProfile={(handle) => onOpenAuthor({ handle, isMine: false })}
      />
    );
  }
  return (
    <View style={styles.body}>
      <View style={styles.header}>
        <Text accessibilityRole="header" variant="display17">
          {t('comments.title')}
        </Text>
        <Button label={t('comments.close')} variant="ghost" size="md" onPress={onClose} />
      </View>
      <CommentList
        postId={postId}
        highlightId={highlightId}
        onSelect={setSelected}
        onReply={(comment) => setReplyTo(replyTargetOf(comment))}
        onOpenLikers={setLikersOf}
        onOpenAuthor={onOpenAuthor}
        onLikeError={(error) =>
          setNotice({ kind: 'error', code: rpcErrorCodeOf(error) ?? 'UNKNOWN' })
        }
      />
      {notice?.kind === 'done' ? (
        <Toast tone="success" message={t(`actions.${notice.notice}`)} />
      ) : null}
      {notice?.kind === 'error' ? <Toast message={tErrors(`rpc.${notice.code}`)} /> : null}
      <CommentComposer postId={postId} replyTo={replyTo} onCancelReply={() => setReplyTo(null)} />
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
