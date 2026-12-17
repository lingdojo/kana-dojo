'use client';

import { useCallback, useEffect, useState } from 'react';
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
 */
export function useSessionHistory(): UseSessionHistoryResult {
  const [sessions, setSessions] = useState<SessionRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const loaded = await getAllSessions();
      setSessions(loaded);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load session history');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { sessions, isLoading, error, reload: load };
}
