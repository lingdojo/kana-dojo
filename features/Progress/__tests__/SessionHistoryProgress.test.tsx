import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { getAllSessions } from '@/shared/utils/sessionHistory';
import SessionHistoryProgress from '../components/history/SessionHistoryProgress';

vi.mock('@/shared/utils/sessionHistory', () => ({ getAllSessions: vi.fn() }));
vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: vi.fn() }),
}));

const mk = (id: string, dojoType: string, accuracy: number) => ({
  id,
  dojoType,
  sessionType: 'classic',
  gameMode: 'classic',
  startedAt: 0,
  endedAt: Date.now(),
  durationMs: 1000,
  endedReason: 'completed',
  endedAbruptly: false,
  selectionContext: { selectedSets: [], selectedCount: 0, route: '/' },
  summary: {
    correct: 1,
    wrong: 0,
    accuracy,
    bestStreak: 1,
    stars: 0,
    totalAttempts: 1,
  },
  attempts: [],
  modePayload: {},
});

describe('SessionHistoryProgress', () => {
  beforeEach(() => vi.mocked(getAllSessions).mockReset());

  it('shows the empty state with no sessions', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([]);
    render(<SessionHistoryProgress />);
    expect(await screen.findByText(/no sessions/i)).toBeTruthy();
  });

  it('shows the error state with a working retry', async () => {
    vi.mocked(getAllSessions)
      .mockImplementationOnce(() => {
        throw new Error('blocked');
      })
      .mockResolvedValue([]);
    render(<SessionHistoryProgress />);
    const retry = await screen.findByRole('button', { name: /retry/i });
    fireEvent.click(retry);
    expect(await screen.findByText(/no sessions/i)).toBeTruthy();
  });

  it('lists sessions and filters by dojo', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([
      mk('a', 'kana', 1),
      mk('b', 'kanji', 0.5),
    ] as never);
    render(<SessionHistoryProgress />);
    expect(await screen.findByText('50%')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Kana' }));
    expect(screen.queryByText('50%')).toBeNull();
    expect(screen.getByText('100%')).toBeTruthy();
  });
});
