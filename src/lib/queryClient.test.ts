import {
  createQueryClient,
  PERSIST_BUSTER,
  PERSIST_MAX_AGE_MS,
  shouldPersistQuery,
} from './queryClient';

describe('createQueryClient', () => {
  it('tiene in memoria i dati almeno quanto la cache persistita', () => {
    const gcTime = createQueryClient().getDefaultOptions().queries?.gcTime;
    expect(gcTime).toBeGreaterThanOrEqual(PERSIST_MAX_AGE_MS);
  });

  it('crea client indipendenti a ogni chiamata', () => {
    expect(createQueryClient()).not.toBe(createQueryClient());
  });
});

describe('shouldPersistQuery', () => {
  const query = (meta?: Record<string, unknown>) =>
    ({ meta, state: { status: 'success' } }) as unknown as Parameters<typeof shouldPersistQuery>[0];

  it('salva su disco le query riuscite', () => {
    expect(shouldPersistQuery(query())).toBe(true);
  });

  it('non salva su disco le query con dati privati (es. il proprio profilo)', () => {
    expect(shouldPersistQuery(query({ persist: false }))).toBe(false);
  });
});

describe('PERSIST_BUSTER', () => {
  // Dec 20 2026: the Xceed nights saved by the previous version had no coordinates and made the map crash on
  // launch. Changing the buster drops every copy saved by an older version.
  it('scarta la cache salvata prima delle serate Xceed con coordinate', () => {
    expect(PERSIST_BUSTER).toBe('2026-12-20');
  });
});
