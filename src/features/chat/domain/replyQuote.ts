import { z } from 'zod';

// Same cut as the server (get_room_messages / get_dm_messages): the first 80 characters, never a photo path.
export const SNIPPET_LENGTH = 80;

// What the reader gets for a reply: the quoted message, or "unavailable" (not visible to me, deleted, expired).
export type ReplyQuote =
  | {
      available: true;
      id: string;
      authorHandle: string;
      kind: 'text' | 'photo';
      snippet: string | null;
    }
  | { available: false; id: string | null };

// What the composer is replying to.
export type ReplyTarget = {
  id: string;
  handle: string;
  kind: 'text' | 'photo';
  snippet: string | null;
};

const visibleSchema = z.object({
  id: z.string(),
  author_handle: z.string(),
  kind: z.enum(['text', 'photo']),
  snippet: z.string().nullable(),
});
const unavailableSchema = z.object({ id: z.string().optional(), unavailable: z.literal(true) });

// Tolerant: a server without the reply migration sends nothing, and anything odd is simply "no quote".
export function parseReplyQuote(raw: unknown): ReplyQuote | null {
  const unavailable = unavailableSchema.safeParse(raw);
  if (unavailable.success) return { available: false, id: unavailable.data.id ?? null };
  const visible = visibleSchema.safeParse(raw);
  if (!visible.success) return null;
  const { id, author_handle: authorHandle, kind, snippet } = visible.data;
  return { available: true, id, authorHandle, kind, snippet };
}

type Quotable = { id: string; handle: string; kind: 'text' | 'photo'; text: string | null };

export function replyTargetOf({ id, handle, kind, text }: Quotable): ReplyTarget {
  return {
    id,
    handle,
    kind,
    snippet: kind === 'photo' || text === null ? null : [...text].slice(0, SNIPPET_LENGTH).join(''),
  };
}

export function quoteOfTarget(target: ReplyTarget): ReplyQuote {
  return {
    available: true,
    id: target.id,
    authorHandle: target.handle,
    kind: target.kind,
    snippet: target.snippet,
  };
}
