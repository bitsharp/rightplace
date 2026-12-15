export type Messageable = { userId: string; handle: string };

const normalize = (text: string): string => text.trim().replace(/^@/, '').toLowerCase();

// Who I can write to: an accepted follow in either direction (private.is_linked). The lists come from the
// server already filtered (accepted only, no blocks); the server checks again when the thread opens.
export function matchFriends(
  following: readonly Messageable[],
  followers: readonly Messageable[],
  query: string,
): Messageable[] {
  const needle = normalize(query);
  if (needle === '') return [];
  const byId = new Map<string, Messageable>();
  for (const person of [...following, ...followers]) byId.set(person.userId, person);
  return [...byId.values()]
    .filter((person) => person.handle.toLowerCase().includes(needle))
    .sort((a, b) => a.handle.localeCompare(b.handle));
}
