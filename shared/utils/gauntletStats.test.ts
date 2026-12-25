import { beforeEach, expect, it, vi } from 'vitest';
import localforage from 'localforage';
import { getOverallStats, saveSession } from './gauntletStats';

vi.mock('localforage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

beforeEach(() => {
  let stored: unknown = null;
  vi.mocked(localforage.getItem).mockImplementation(
    async () => stored as never,
  );
  vi.mocked(localforage.setItem).mockImplementation(async (_key, value) => {
    stored = structuredClone(value);
    return value;
  });
});

it('retains the fastest completed time after its session is trimmed', async () => {
  const stats: Parameters<typeof saveSession>[0] = {
    timestamp: 0,
    dojoType: 'kana',
    difficulty: 'normal',
    repetitionsPerChar: 1,
    gameMode: 'Pick',
    totalCharacters: 1,
    completed: true,
    correctAnswers: 1,
    wrongAnswers: 0,
    bestStreak: 1,
    currentStreak: 1,
    totalQuestions: 1,
    accuracy: 1,
    startingLives: 1,
    livesRemaining: 1,
    livesLost: 0,
    livesRegenerated: 0,
    totalTimeMs: 1000,
    averageTimePerQuestionMs: 1000,
    fastestAnswerMs: 1000,
    slowestAnswerMs: 1000,
    questionsCompleted: 1,
    characterStats: {},
    selectedSets: [],
  };

  await saveSession(stats);
  for (let i = 0; i < 100; i++) {
    await saveSession({ ...stats, totalTimeMs: 2000 });
  }

  expect((await getOverallStats('kana')).fastestTime).toBe(1000);
  expect((await getOverallStats('kanji')).fastestTime).toBeNull();
});
