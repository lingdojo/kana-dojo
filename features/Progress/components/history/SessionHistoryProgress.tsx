'use client';

import { useMemo, useState } from 'react';
import { Accordion } from '@/shared/ui/components/accordion';
import { useSessionHistory } from '../../hooks/useSessionHistory';
import {
  filterSessions,
  type SessionFilterState,
} from '../../lib/sessionHistoryView';
import SessionCard from './SessionCard';
import SessionFilters from './SessionFilters';

const DEFAULT_FILTERS: SessionFilterState = { dojo: 'all', dateRange: 'all' };

/**
 * Session History view for the Progress page. Reads the recorded session
 * log after mount and lets the user filter and expand it.
 */
export default function SessionHistoryProgress({
  className,
}: {
  className?: string;
}) {
  const { sessions, isLoading, error, reload } = useSessionHistory();
  const [filters, setFilters] = useState<SessionFilterState>(DEFAULT_FILTERS);

  const filtered = useMemo(
    () => filterSessions(sessions, filters),
    [sessions, filters],
  );

  return (
    <div className={className}>
      <div className='mb-4 space-y-1'>
        <h2 className='text-2xl font-semibold text-(--main-color)'>
          Session History
        </h2>
        <p className='text-sm text-(--secondary-color)'>
          Every completed training session, newest first.
        </p>
      </div>

      <SessionFilters filters={filters} onChange={setFilters} />

      <div className='mt-4'>
        {isLoading ? (
          <div className='space-y-2' aria-label='Loading session history'>
            {[0, 1, 2].map(i => (
              <div
                key={i}
                className='h-12 animate-pulse rounded-md bg-(--card-color)'
              />
            ))}
          </div>
        ) : error ? (
          <div className='space-y-2 py-6 text-center'>
            <p className='text-sm text-(--secondary-color)'>{error}</p>
            <button
              type='button'
              onClick={() => void reload()}
              className='rounded-md border border-(--border-color) px-3 py-1 text-sm text-(--main-color)'
            >
              Retry
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <p className='py-6 text-center text-sm text-(--secondary-color)'>
            {sessions.length === 0
              ? 'No sessions yet - complete a training session to see it here.'
              : 'No sessions match these filters.'}
          </p>
        ) : (
          <Accordion type='multiple'>
            {filtered.map(session => (
              <SessionCard key={session.id} session={session} />
            ))}
          </Accordion>
        )}
      </div>
    </div>
  );
}
