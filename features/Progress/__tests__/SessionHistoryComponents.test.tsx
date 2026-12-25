import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Accordion } from '@/shared/ui/components/accordion';
import SessionCard from '../components/history/SessionCard';
import SessionFilters from '../components/history/SessionFilters';
import type { SessionRecord } from '@/shared/utils/sessionHistory';

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: vi.fn() }),
}));

const session = {
  id: 's1',
  sessionType: 'blitz',
  dojoType: 'kanji',
  gameMode: 'blitz',
  startedAt: 0,
  endedAt: 1000,
  durationMs: 192000,
  endedReason: 'completed',
  endedAbruptly: false,
  selectionContext: { selectedSets: [], selectedCount: 0, route: '/kanji' },
  summary: {
    correct: 3,
    wrong: 1,
    accuracy: 0.75,
    bestStreak: 2,
    stars: 0,
    totalAttempts: 4,
  },
  attempts: [],
  modePayload: {},
} as unknown as SessionRecord;

describe('SessionCard', () => {
  it('shows summary info and only renders details when expanded', async () => {
    render(
      <Accordion type='multiple'>
        <SessionCard session={session} />
      </Accordion>,
    );
    expect(screen.getByText('Kanji')).toBeTruthy();
    expect(screen.getByText('Completed')).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('3m 12s')).toBeTruthy();
    expect(screen.queryByText(/no attempts/i)).toBeNull(); // collapsed
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText(/no attempts/i)).toBeTruthy();
  });

  it('labels a quit as Quit', () => {
    render(
      <Accordion type='multiple'>
        <SessionCard
          session={{ ...session, endedReason: 'manual_quit' } as SessionRecord}
        />
      </Accordion>,
    );
    expect(screen.getByText('Quit')).toBeTruthy();
  });
});

describe('SessionFilters', () => {
  it('emits the updated filter state', () => {
    const onChange = vi.fn();
    render(
      <SessionFilters
        filters={{ dojo: 'all', dateRange: 'all' }}
        onChange={onChange}
      />,
    );
    fireEvent.click(screen.getByText('Kanji'));
    expect(onChange).toHaveBeenCalledWith({ dojo: 'kanji', dateRange: 'all' });
    fireEvent.click(screen.getByText('7 days'));
    expect(onChange).toHaveBeenLastCalledWith({
      dojo: 'all',
      dateRange: '7d',
    });
  });
});
