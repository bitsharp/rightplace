import { z } from 'zod';

import { supabase } from '@/lib/supabase';

import { backoffMs } from './realtime';

// Where the INSERTs come from; the night chat by default, direct messages pass their own.
type Source = { table: string; column: string; channel: string };

type Options = {
  roomId: string;
  source?: Source;
  onInsert: (row: unknown) => void;
  // The author deleted a message (any room: a DELETE carries only the id, so the caller checks its own list).
  onDelete?: (messageId: string) => void;
  // Night chat only: a like was added or removed in this room. Realtime applies the table policy per subscriber, so it
  // only reaches people who may see the message and the person who liked; the data itself is re-read through the RPC.
  onLikeChange?: () => void;
  // Called after any gap in the connection: messages sent meanwhile were never delivered, so reload them.
  onRecovered: () => void;
};

export type RoomConnection = { reconnectNow: () => void; stop: () => void };

type Status = 'SUBSCRIBED' | 'TIMED_OUT' | 'CLOSED' | 'CHANNEL_ERROR';

// One Realtime channel per open chat. A stale channel's late status events are ignored through `generation`,
// so closing a channel ourselves never schedules a reconnect.
class RoomChannel implements RoomConnection {
  private generation = 0;
  private attempt = 0;
  private needsRecovery = false;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private channel: ReturnType<typeof supabase.channel> | null = null;

  constructor(private readonly options: Options) {
    this.open();
  }

  reconnectNow = () => {
    clearTimeout(this.timer);
    this.close();
    this.open();
    this.options.onRecovered();
  };

  stop = () => {
    this.stopped = true;
    clearTimeout(this.timer);
    this.close();
  };

  private close() {
    this.generation += 1;
    if (this.channel) void supabase.removeChannel(this.channel);
    this.channel = null;
  }

  private open() {
    const mine = ++this.generation;
    const { roomId, onInsert, onLikeChange, onDelete } = this.options;
    const { table, column, channel } = this.options.source ?? {
      table: 'chat_messages',
      column: 'room_id',
      channel: `room:${roomId}`,
    };
    const inserts = supabase.channel(channel).on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table,
        filter: `${column}=eq.${roomId}`,
      },
      (payload) => onInsert(payload.new),
    );
    // A DELETE carries only the primary key, so it is not filtered by room: any change just means "re-read".
    const withLikes = onLikeChange
      ? inserts.on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'chat_message_likes',
            filter: `room_id=eq.${roomId}`,
          },
          () => onLikeChange(),
        )
      : inserts;
    const withDeletes = onDelete
      ? withLikes.on(
          'postgres_changes',
          { event: 'DELETE', schema: 'public', table },
          (payload) => {
            const id = deletedId(payload.old);
            if (id) onDelete(id);
          },
        )
      : withLikes;
    this.channel = withDeletes.subscribe((status) => this.onStatus(mine, status));
  }

  private onStatus(generation: number, status: Status) {
    if (this.stopped || generation !== this.generation) return;
    if (status !== 'SUBSCRIBED') return this.scheduleRetry();
    this.attempt = 0;
    if (this.needsRecovery) this.options.onRecovered();
    this.needsRecovery = false;
  }

  private scheduleRetry() {
    this.needsRecovery = true;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.close();
      this.open();
    }, backoffMs(this.attempt++));
  }
}

function deletedId(old: unknown): string | null {
  const parsed = z.object({ id: z.string() }).safeParse(old);
  return parsed.success ? parsed.data.id : null;
}

export function startRoomConnection(options: Options): RoomConnection {
  return new RoomChannel(options);
}
