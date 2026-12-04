import { fireEvent, render, screen } from '@testing-library/react-native';

import { useAvatarViewer } from '@/components/ui/avatarViewerStore';

import type { PostComment } from '../domain/types';
import { CommentRow } from './CommentRow';

jest.mock('@/lib/useDoubleTap', () => ({ useDoubleTap: () => jest.fn() }));

const comment = {
  id: 'c1',
  userId: 'u-volpe',
  handle: 'volpe.viola',
  text: 'che serata',
  createdAt: '2026-11-13T12:00:00Z',
  isMine: false,
  likeCount: 0,
  likedByMe: false,
  replyCount: 0,
  topLiker: null,
} as unknown as PostComment;

const renderRow = (avatars: Record<string, string>, onOpenAuthor = jest.fn()) =>
  render(
    <CommentRow
      comment={comment}
      isReply={false}
      highlighted={false}
      avatars={avatars}
      onToggleLike={jest.fn()}
      onReply={jest.fn()}
      onSelect={jest.fn()}
      onOpenAuthor={onOpenAuthor}
      onOpenLikers={jest.fn()}
    />,
  );

beforeEach(() => useAvatarViewer.setState({ photo: null, hosts: [] }));

describe('CommentRow: la foto dell’autore', () => {
  it('il tocco apre il profilo, la pressione lunga ingrandisce la foto', async () => {
    const onOpenAuthor = jest.fn();
    await renderRow({ 'u-volpe': 'https://signed.test/a/v' }, onOpenAuthor);
    const face = screen.getByRole('button', { name: 'ui:avatar.enlarge' });
    await fireEvent.press(face);
    expect(onOpenAuthor).toHaveBeenCalledWith(comment);
    await fireEvent(face, 'longPress');
    expect(useAvatarViewer.getState().photo).toEqual({
      uri: 'https://signed.test/a/v',
      cacheKey: 'u-volpe',
    });
  });

  it('con la sola iniziale non c’è nulla da ingrandire', async () => {
    await renderRow({});
    expect(screen.queryByRole('button', { name: 'ui:avatar.enlarge' })).toBeNull();
  });
});
