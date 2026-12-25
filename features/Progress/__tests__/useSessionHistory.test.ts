import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { getAllSessions } from '@/shared/utils/sessionHistory';
import { useSessionHistory } from '../hooks/useSessionHistory';

vi.mock('@/shared/utils/sessionHistory', () => ({ getAllSessions: vi.fn() }));

describe('useSessionHistory', () => {
  beforeEach(() => vi.mocked(getAllSessions).mockReset());

  it('loads sessions and clears loading', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([{ id: 'a' } as never]);
    const { result } = renderHook(() => useSessionHistory());
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.sessions).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('sets an error message on failure', async () => {
    vi.mocked(getAllSessions).mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    const { result } = renderHook(() => useSessionHistory());
    await waitFor(() => expect(result.current.error).toBe('blocked'));
    expect(result.current.sessions).toEqual([]);
  });

  it('reload refetches', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([]);
    const { result } = renderHook(() => useSessionHistory());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.reload());
    expect(getAllSessions).toHaveBeenCalledTimes(2);
  });

  it('ignores a stale response that resolves after a newer reload', async () => {
    let resolveFirst!: (value: never) => void;
    vi.mocked(getAllSessions)
      .mockImplementationOnce(
        () =>
          new Promise(resolve => {
            resolveFirst = resolve as never;
          }) as never,
      )
      .mockResolvedValueOnce([{ id: 'new' }] as never);
    const { result } = renderHook(() => useSessionHistory());
    await act(async () => {
      await result.current.reload();
    });
    await act(async () => {
      resolveFirst([{ id: 'old' }] as never);
    });
    expect(result.current.sessions.map(s => s.id)).toEqual(['new']);
  });
});
