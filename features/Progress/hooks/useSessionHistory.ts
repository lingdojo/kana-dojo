'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getAllSessions,
  type SessionRecord,
} from '@/shared/utils/sessionHistory';

export interface UseSessionHistoryResult {
  sessions: SessionRecord[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

/**
 * Load the finalized session history from local storage.
 *
 * Runs after mount only (never during SSR) and keeps the error message so
 * the page can offer a retry instead of pretending the history is empty.
 * Overlapping loads (e.g. retry clicked twice) resolve by request order:
 * only the newest request may write state.
 */
export function useSessionHistory(): UseSessionHistoryResult {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const fetchInto = useCallback(async (request: number) => {
    try {
      const loaded = await getAllSessions();
      if (request === requestRef.current) {
        setSessions(loaded);
        setError(null);
      }
    } catch (err) {
      if (request === requestRef.current) {
        setError(
          err instanceof Error ? err.message : 'Failed to load session history',
        );
      }
    } finally {
      if (request === requestRef.current) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const request = ++requestRef.current;
    void fetchInto(request);
    return () => {
      requestRef.current += 1;
    };
  }, [fetchInto]);

  const reload = useCallback(async () => {
    const request = ++requestRef.current;
    setIsLoading(true);
    setError(null);
    await fetchInto(request);
  }, [fetchInto]);

  return { sessions, isLoading, error, reload };
}
