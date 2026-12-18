export type FeedPost = {
  id: string;
  authorId: string;
  authorHandle: string;
  venueName: string | null;
  // Date the night started (YYYY-MM-DD, city calendar); null if the venue/night was removed.
  nightDate: string | null;
  caption: string | null;
  hasPhoto: boolean;
  // Kept as the server wrote it (microseconds): it is the keyset cursor, a Date would lose precision.
  visibleFrom: string;
  expiresAt: string;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isMine: boolean;
  // One person to name in "Piace a @x e altri N" (never me); absent where the server does not send it (stories).
  topLiker?: TopLiker | null;
};

export type PostTarget = {
  nightId: string | null;
  eventId: string | null;
  venueName: string;
  nightDate: string | null;
  roomId: string | null;
};

// The most recent person who liked something, as the server shows it to me (my linked friends first).
export type TopLiker = { userId: string; handle: string };

export type PostComment = {
  id: string;
  // Null for a top-level comment; replies have ONE level and point to the top-level comment.
  parentId: string | null;
  userId: string;
  handle: string;
  text: string;
  createdAt: string;
  isMine: boolean;
  canDelete: boolean;
  likeCount: number;
  likedByMe: boolean;
  replyCount: number;
  topLiker: TopLiker | null;
};

export type { Liker as PostLiker } from '@/features/friends/likers';

export type FeedCursor = { beforeVisible: string; beforeId: string };
