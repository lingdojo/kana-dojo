'use client';

import { useClick } from '@/shared/hooks/generic/useAudio';
import { cn } from '@/shared/utils/utils';
import type {
  DateRangeFilter,
  DojoFilter,
  SessionFilterState,
} from '../../lib/sessionHistoryView';

const DOJO_OPTIONS: { value: DojoFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'kana', label: 'Kana' },
  { value: 'kanji', label: 'Kanji' },
  { value: 'vocabulary', label: 'Vocabulary' },
];

const DATE_OPTIONS: { value: DateRangeFilter; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
];

/**
 * Dojo and date-range filter chips for the session history list.
 */
export default function SessionFilters({
  filters,
  onChange,
}: {
  filters: SessionFilterState;
  onChange: (next: SessionFilterState) => void;
}) {
  const { playClick } = useClick();

  const chipClass = (selected: boolean) =>
    cn(
      'rounded-full border px-3 py-1 text-xs transition-colors',
      selected
        ? 'border-(--main-color) bg-(--main-color) text-(--background-color)'
        : 'border-(--border-color) text-(--secondary-color) hover:text-(--main-color)',
    );

  const pickDojo = (dojo: DojoFilter) => {
    playClick();
    onChange({ ...filters, dojo });
  };

  const pickDateRange = (dateRange: DateRangeFilter) => {
    playClick();
    onChange({ ...filters, dateRange });
  };

  return (
    <div className='flex flex-wrap items-center gap-x-6 gap-y-2'>
      <div className='flex flex-wrap items-center gap-1'>
        {DOJO_OPTIONS.map(option => (
          <button
            key={option.value}
            type='button'
            className={chipClass(filters.dojo === option.value)}
            onClick={() => pickDojo(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className='flex flex-wrap items-center gap-1'>
        {DATE_OPTIONS.map(option => (
          <button
            key={option.value}
            type='button'
            className={chipClass(filters.dateRange === option.value)}
            onClick={() => pickDateRange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
