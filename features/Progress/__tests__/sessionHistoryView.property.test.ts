import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  filterSessions,
  formatDuration,
  formatPercent,
  accuracyPercent,
  groupAttemptsByQuestion,
} from '../lib/sessionHistoryView';
import type { AttemptEvent } from '@/shared/utils/sessionHistory';

const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;

const sessionArb = fc.record({
  id: fc.uuid(),
  dojoType: fc.constantFrom(
    'kana' as const,
    'kanji' as const,
    'vocabulary' as const,
  ),
  endedAt: fc.integer({ min: NOW - 90 * DAY, max: NOW }),
});

const cutoff = (range: 'today' | '7d' | '30d') =>
  range === 'today'
    ? new Date(NOW).setHours(0, 0, 0, 0)
    : NOW - (range === '7d' ? 7 : 30) * DAY;

describe('filterSessions', () => {
  it('returns every session untouched for the default filters', () => {
    fc.assert(
      fc.property(fc.array(sessionArb), sessions => {
        const out = filterSessions(
          sessions,
          { dojo: 'all', dateRange: 'all' },
          NOW,
        );
        expect(out).toEqual(sessions);
      }),
    );
  });

  it('keeps only the selected dojo', () => {
    fc.assert(
      fc.property(fc.array(sessionArb), sessions => {
        const out = filterSessions(
          sessions,
          { dojo: 'kanji', dateRange: 'all' },
          NOW,
        );
        expect(out.every(s => s.dojoType === 'kanji')).toBe(true);
        expect(out.length).toBe(
          sessions.filter(s => s.dojoType === 'kanji').length,
        );
      }),
    );
  });

  it('keeps exactly the sessions inside each date range', () => {
    fc.assert(
      fc.property(fc.array(sessionArb), sessions => {
        for (const range of ['today', '7d', '30d'] as const) {
          const out = filterSessions(
            sessions,
            { dojo: 'all', dateRange: range },
            NOW,
          );
          const expected = sessions.filter(
            s => s.endedAt >= cutoff(range) && s.endedAt <= NOW,
          );
          expect(out).toEqual(expected);
        }
      }),
    );
  });

  it('includes a session at local midnight in today', () => {
    const midnight = new Date(2026, 5, 15, 0, 0, 0).getTime();
    const out = filterSessions(
      [{ dojoType: 'kana' as const, endedAt: midnight }],
      { dojo: 'all', dateRange: 'today' },
      NOW,
    );
    expect(out).toHaveLength(1);
  });

  it('combines dojo and date filters', () => {
    const sessions = [
      { dojoType: 'kana' as const, endedAt: NOW - 2 * DAY },
      { dojoType: 'kana' as const, endedAt: NOW - 20 * DAY },
      { dojoType: 'kanji' as const, endedAt: NOW - 2 * DAY },
    ];
    const out = filterSessions(
      sessions,
      { dojo: 'kana', dateRange: '7d' },
      NOW,
    );
    expect(out).toEqual([sessions[0]]);
  });
});

describe('formatting', () => {
  it('formatDuration handles 0, negatives, sub-minute, minutes and hours', () => {
    expect(formatDuration(0)).toBe('0s');
    expect(formatDuration(-500)).toBe('0s');
    expect(formatDuration(45_000)).toBe('45s');
    expect(formatDuration(192_000)).toBe('3m 12s');
    expect(formatDuration(3_840_000)).toBe('1h 4m');
  });

  it('formatPercent rounds and clamps to 0-100', () => {
    fc.assert(
      fc.property(fc.double({ min: -1, max: 2, noNaN: true }), f => {
        const n = Number(formatPercent(f).replace('%', ''));
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(100);
      }),
    );
    expect(formatPercent(0.734)).toBe('73%');
  });

  it('accuracyPercent is 0 for an empty total and 100 for all correct', () => {
    expect(accuracyPercent(0, 0)).toBe(0);
    expect(accuracyPercent(3, 0)).toBe(100);
    expect(accuracyPercent(1, 2)).toBe(33);
  });
});

const mkAttempt = (o: Partial<AttemptEvent>): AttemptEvent => ({
  idx: 0,
  ts: 0,
  questionId: 'q1',
  questionPrompt: 'あ',
  expectedAnswers: ['a'],
  userAnswer: 'a',
  inputKind: 'pick',
  isCorrect: true,
  ...o,
});

describe('groupAttemptsByQuestion', () => {
  it('preserves first-seen order and conserves totals', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            questionId: fc.constantFrom('q1', 'q2', 'q3'),
            isCorrect: fc.boolean(),
          }),
        ),
        raw => {
          const attempts = raw.map((r, i) => mkAttempt({ ...r, idx: i }));
          const groups = groupAttemptsByQuestion(attempts);
          const totalCorrect = groups.reduce((n, g) => n + g.correct, 0);
          const totalWrong = groups.reduce((n, g) => n + g.wrong, 0);
          expect(totalCorrect + totalWrong).toBe(attempts.length);
          const firstSeen = [...new Set(raw.map(r => r.questionId))];
          expect(groups.map(g => g.questionId)).toEqual(firstSeen);
        },
      ),
    );
  });

  it('returns [] for no attempts', () => {
    expect(groupAttemptsByQuestion([])).toEqual([]);
  });
});
