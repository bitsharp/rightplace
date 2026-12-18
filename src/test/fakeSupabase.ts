// In-memory stand-in for the Supabase client (the only external boundary of auth/profile code).
// Registered globally in jest.setup.ts as the `@/lib/supabase` module; reset before every test.
import { TERMS_VERSION } from '@/features/legal/termsVersion';

type AuthEvent =
  'INITIAL_SESSION' | 'SIGNED_IN' | 'SIGNED_OUT' | 'TOKEN_REFRESHED' | 'USER_UPDATED';
type Listener = (event: AuthEvent, session: FakeSession | null) => void;

export type FakeSession = {
  access_token: string;
  user: {
    id: string;
    email: string;
    email_confirmed_at: string | null;
    user_metadata?: Record<string, unknown>;
  };
};

type Result = { data: unknown; error: unknown };

const state = {
  session: null as FakeSession | null,
  tables: {} as Record<string, Record<string, unknown>[]>,
  listeners: new Set<Listener>(),
};

// Reads "cities.slug" from { cities: { slug } } so tests can filter on embedded relations.
function readPath(row: Record<string, unknown>, key: string): unknown {
  return key
    .split('.')
    .reduce<unknown>(
      (node, part) =>
        typeof node === 'object' && node !== null
          ? (node as Record<string, unknown>)[part]
          : undefined,
      row,
    );
}

function queryBuilder(table: string) {
  const filters: ((row: Record<string, unknown>) => boolean)[] = [];
  let sort: { key: string; ascending: boolean } | null = null;
  let max = Infinity;
  const rows = () => {
    const matching = (state.tables[table] ?? []).filter((row) =>
      filters.every((test) => test(row)),
    );
    const ordered = sort
      ? [...matching].sort((a, b) => {
          const left = String(readPath(a, sort!.key));
          const right = String(readPath(b, sort!.key));
          return (left < right ? -1 : left > right ? 1 : 0) * (sort!.ascending ? 1 : -1);
        })
      : matching;
    return ordered.slice(0, max);
  };
  const builder = {
    select: (_columns?: string) => builder,
    eq: (key: string, value: unknown) => {
      filters.push((row) => readPath(row, key) === value);
      return builder;
    },
    in: (key: string, values: unknown[]) => {
      filters.push((row) => values.includes(readPath(row, key)));
      return builder;
    },
    order: (key: string, options?: { ascending?: boolean }) => {
      sort = { key, ascending: options?.ascending ?? true };
      return builder;
    },
    limit: (count: number) => {
      max = count;
      return builder;
    },
    maybeSingle: async (): Promise<Result> => ({ data: rows()[0] ?? null, error: null }),
    // Awaiting the builder returns the list, like the real PostgREST client.
    then: <T>(resolve: (result: Result) => T) => resolve({ data: rows(), error: null }),
  };
  return builder;
}

export type FakeRealtimeStatus = 'SUBSCRIBED' | 'CHANNEL_ERROR' | 'TIMED_OUT' | 'CLOSED';
type ChangeHandler = (payload: {
  new?: Record<string, unknown>;
  old?: Record<string, unknown>;
}) => void;

// Stand-in for a Realtime channel: tests push INSERT payloads and status changes by hand.
export type FakeChannel = {
  name: string;
  filters: Record<string, unknown>[];
  on: (type: string, filter: Record<string, unknown>, handler: ChangeHandler) => FakeChannel;
  subscribe: (callback?: (status: FakeRealtimeStatus) => void) => FakeChannel;
  emitInsert: (row: Record<string, unknown>) => void;
  // Any change (INSERT or DELETE) on a subscription made with event '*', e.g. the likes of a chat.
  emitChange: (row: Record<string, unknown>) => void;
  // A DELETE on a subscription made with event 'DELETE': Realtime sends only the old primary key.
  emitDelete: (old: Record<string, unknown>) => void;
  emitStatus: (status: FakeRealtimeStatus) => void;
};

export const fakeChannels: FakeChannel[] = [];

function createFakeChannel(name: string): FakeChannel {
  const handlers: { event: unknown; handler: ChangeHandler }[] = [];
  let onStatus: ((status: FakeRealtimeStatus) => void) | undefined;
  const channel: FakeChannel = {
    name,
    filters: [],
    on: (_type, filter, handler) => {
      channel.filters.push(filter);
      handlers.push({ event: filter.event, handler });
      return channel;
    },
    subscribe: (callback) => {
      onStatus = callback;
      return channel;
    },
    emitInsert: (row) =>
      handlers
        .filter(({ event }) => event === 'INSERT')
        .forEach(({ handler }) => handler({ new: row })),
    emitChange: (row) =>
      handlers.filter(({ event }) => event === '*').forEach(({ handler }) => handler({ new: row })),
    emitDelete: (old) =>
      handlers.filter(({ event }) => event === 'DELETE').forEach(({ handler }) => handler({ old })),
    emitStatus: (status) => onStatus?.(status),
  };
  fakeChannels.push(channel);
  return channel;
}

// One shared `upload` so tests can assert on what was sent, whatever bucket asked for it.
export const fakeStorageUpload = jest.fn(
  async (path: string, _body: unknown, _options?: unknown): Promise<Result> => ({
    data: { path },
    error: null,
  }),
);

// By default no profile photo is visible to the viewer (the Edge Function returns an empty list).
async function defaultInvoke(name: string, _options?: unknown): Promise<Result> {
  return { data: name === 'avatar-urls' ? { urls: [] } : null, error: null };
}

export const fakeSupabase = {
  auth: {
    getSession: jest.fn(async () => ({ data: { session: state.session }, error: null })),
    onAuthStateChange: jest.fn((listener: Listener) => {
      state.listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => state.listeners.delete(listener) } } };
    }),
    signUp: jest.fn(async (): Promise<Result> => ({
      data: { user: { id: 'new' }, session: null },
      error: null,
    })),
    signInWithPassword: jest.fn(async (): Promise<Result> => ({
      data: { session: state.session },
      error: null,
    })),
    signOut: jest.fn(
      async (_options?: { scope: 'global' | 'local' }): Promise<{ error: unknown }> => {
        setFakeSession(null, 'SIGNED_OUT');
        return { error: null };
      },
    ),
    resend: jest.fn(async (): Promise<Result> => ({ data: {}, error: null })),
    resetPasswordForEmail: jest.fn(async (): Promise<Result> => ({ data: {}, error: null })),
    updateUser: jest.fn(async (): Promise<Result> => ({ data: {}, error: null })),
    signInWithOAuth: jest.fn(async (): Promise<Result> => ({
      data: { provider: 'google', url: 'https://accounts.example/auth' },
      error: null,
    })),
    signInWithIdToken: jest.fn(async (): Promise<Result> => ({
      data: { session: state.session },
      error: null,
    })),
    exchangeCodeForSession: jest.fn(async (): Promise<Result> => ({ data: {}, error: null })),
    startAutoRefresh: jest.fn(),
    stopAutoRefresh: jest.fn(),
  },
  from: jest.fn((table: string) => queryBuilder(table)),
  rpc: jest.fn(async (_name: string, _args?: unknown): Promise<Result> => ({
    data: null,
    error: null,
  })),
  channel: jest.fn((name: string) => createFakeChannel(name)),
  removeChannel: jest.fn(async (_channel: FakeChannel) => 'ok'),
  storage: { from: jest.fn((_bucket: string) => ({ upload: fakeStorageUpload })) },
  functions: {
    invoke: jest.fn(defaultInvoke),
  },
};

type RpcResponse = unknown | ((args: unknown) => unknown);

// Answers each RPC by name; names not listed return no data (like the default fake).
// Always-mounted observers (tab badges, bell dot, reminder planning) call these on every screen: an empty
// answer keeps a test that does not care about them from waiting on a failing query's retries.
const BACKGROUND_RPC_DEFAULTS: Record<string, RpcResponse> = {
  get_my_chat_rooms: [],
  get_my_activity: [],
  get_my_declaration: [],
};

export function setFakeRpc(responses: Record<string, RpcResponse>): void {
  fakeSupabase.rpc.mockImplementation(async (name: string, args?: unknown): Promise<Result> => {
    const response = { ...BACKGROUND_RPC_DEFAULTS, ...responses }[name];
    const data = typeof response === 'function' ? response(args) : response;
    return { data: data ?? null, error: null };
  });
}

export function setFakeSession(session: FakeSession | null, event: AuthEvent = 'SIGNED_IN'): void {
  state.session = session;
  state.listeners.forEach((listener) => listener(event, session));
}

export function setFakeTable(table: string, rows: Record<string, unknown>[]): void {
  state.tables[table] = rows;
}

export function fakeUserSession(overrides: Partial<FakeSession['user']> = {}): FakeSession {
  return {
    access_token: 'token',
    user: {
      id: 'user-1',
      email: 'lince@example.com',
      email_confirmed_at: '2026-11-01T10:00:00Z',
      ...overrides,
    },
  };
}

export function fakeProfileRow(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'user-1',
    handle: 'lince.rosso',
    handle_changed_at: null,
    handle_confirmed_at: '2026-11-01T10:00:00Z',
    handle_window_started_at: null,
    handle_window_changes: 0,
    birth_date: '2000-05-10',
    gender: 'female',
    locale: 'it',
    location_opt_in: false,
    contacts_opt_in: false,
    is_creator: false,
    is_support: false,
    deleted_at: null,
    cities: { slug: 'milano' },
    // consent already given for the current terms: tests of other flows must not stop at the consent step
    terms_accepted_at: '2026-12-11T10:00:00Z',
    terms_version: TERMS_VERSION,
    ...overrides,
  };
}

export function resetFakeSupabase(): void {
  fakeChannels.length = 0;
  state.session = null;
  state.tables = {};
  state.listeners.clear();
  jest.clearAllMocks();
  // a test that stubbed the Edge Functions must not leak into the next one
  fakeSupabase.functions.invoke.mockImplementation(defaultInvoke);
}
