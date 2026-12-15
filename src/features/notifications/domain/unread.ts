type RoomSummary = { roomId: string; lastAt: string | null; lastHandle: string | null };

// Timestamps come from two clocks and in two spellings (server "+00:00" or another offset, phone "Z"): comparing
// the text gave wrong answers and left badges on (Miro, Dec 2026). Always compare the instants.
const instant = (iso: string): number => Date.parse(iso);

export function isLater(a: string, b: string): boolean {
  return instant(a) > instant(b);
}

export function latestInstant(values: readonly string[]): string | null {
  return values.reduce<string | null>(
    (latest, value) => (latest === null || isLater(value, latest) ? value : latest),
    null,
  );
}

// A room whose last VISIBLE message is someone else's and newer than my local "last read".
// Visibility is already decided by the server (get_my_chat_rooms), so strangers never count.
export function isRoomUnread(
  room: RoomSummary,
  readAt: string | undefined,
  myHandle: string,
): boolean {
  if (room.lastAt === null || room.lastHandle === null || room.lastHandle === myHandle)
    return false;
  return readAt === undefined || isLater(room.lastAt, readAt);
}

export function unreadRooms(
  rooms: readonly RoomSummary[],
  lastReadAt: Readonly<Record<string, string>>,
  myHandle: string,
): number {
  return rooms.filter((room) => isRoomUnread(room, lastReadAt[room.roomId], myHandle)).length;
}

export function unseenActivity(
  activity: readonly { createdAt: string }[],
  seenAt: string | null,
): number {
  return activity.filter((item) => seenAt === null || isLater(item.createdAt, seenAt)).length;
}
