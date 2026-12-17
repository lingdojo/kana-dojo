import { describe, it, expect, vi, beforeEach } from 'vitest';
import localforage from 'localforage';
import { getAllSessions } from '../sessionHistory';

vi.mock('localforage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

const record = (id: string) => ({ id }) as never;

describe('getAllSessions', () => {
  beforeEach(() => vi.mocked(localforage.getItem).mockReset());

  it('returns sessions in sessionOrder order, dropping dangling ids', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue({
      version: 1,
      sessionOrder: ['b', 'a', 'missing'],
      sessionsById: { a: record('a'), b: record('b') },
    } as never);
    const sessions = await getAllSessions();
    expect(sessions.map(s => s.id)).toEqual(['b', 'a']);
  });

  it('returns [] when the store is absent or has an unknown version', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue(null);
    expect(await getAllSessions()).toEqual([]);
    vi.mocked(localforage.getItem).mockResolvedValue({ version: 99 } as never);
    expect(await getAllSessions()).toEqual([]);
  });

  it('returns [] for a structurally corrupt store', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue({
      version: 1,
      sessionOrder: 'not-an-array',
      sessionsById: null,
    } as never);
    expect(await getAllSessions()).toEqual([]);
  });

  it('drops ids that only exist on the prototype chain', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue({
      version: 1,
      sessionOrder: ['toString', 'constructor', 'a'],
      sessionsById: { a: record('a') },
    } as never);
    const sessions = await getAllSessions();
    expect(sessions.map(s => s.id)).toEqual(['a']);
  });

  it('drops own-property values that are not session objects', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue({
      version: 1,
      sessionOrder: ['weird', 'a'],
      sessionsById: { weird: 42, a: record('a') },
    } as never);
    const sessions = await getAllSessions();
    expect(sessions.map(s => s.id)).toEqual(['a']);
  });
});
