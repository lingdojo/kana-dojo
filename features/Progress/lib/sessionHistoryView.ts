import type { AttemptEvent, DojoType } from '@/shared/utils/sessionHistory';

/**
 * View-model helpers for the session history page.
 *
 * Everything here is pure so the filtering, formatting and grouping rules
 * can be property-tested without touching storage or React.
 */

export type DojoFilter = 'all' | DojoType;
export type DateRangeFilter = 'all' | 'today' | '7d' | '30d';

export interface SessionFilterState {
  dojo: DojoFilter;
  dateRange: DateRangeFilter;
}

const DAY_MS = 86_400_000;

/**
 * Filter sessions by dojo type and ending date, preserving order.
 *
 * Date ranges are inclusive windows ending at `now`: `today` starts at the
 * local midnight of `now`, `7d`/`30d` roll back whole days. Timestamps in
 * the future (clock skew) are excluded from ranged filters.
 */
export function filterSessions<
  T extends { dojoType: DojoType; endedAt: number },
>(sessions: T[], filters: SessionFilterState, now: number = Date.now()): T[] {
  const cutoff =
    filters.dateRange === 'today'
      ? new Date(now).setHours(0, 0, 0, 0)
      : filters.dateRange === 'all'
        ? -Infinity
        : now - (filters.dateRange === '7d' ? 7 : 30) * DAY_MS;

  const bounded = filters.dateRange !== 'all';

  return sessions.filter(
    session =>
      (filters.dojo === 'all' || session.dojoType === filters.dojo) &&
      session.endedAt >= cutoff &&
      (!bounded || session.endedAt <= now),
  );
}

/** Human-readable duration: '0s', '45s', '3m 12s', '1h 4m'. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes}m ${totalSeconds % 60}s`;
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
}

/** Fraction (0-1) as a rounded percentage string, clamped to 0-100. */
export function formatPercent(fraction: number): string {
  const clamped = Math.min(1, Math.max(0, Number.isFinite(fraction) ? fraction : 0));
  return `${Math.round(clamped * 100)}%`;
}

/** Rounded accuracy percentage; 0 when there is nothing to score. */
export function accuracyPercent(correct: number, wrong: number): number {
  const total = correct + wrong;
  return total === 0 ? 0 : Math.round((correct / total) * 100);
}

export interface QuestionGroup {
  questionId: string;
  prompt: string;
  expectedAnswers: string[];
  correct: number;
  wrong: number;
  attempts: AttemptEvent[];
}

/**
 * Group a session's attempts by question, in first-seen order.
 * Prompt and expected answers come from the question's first attempt.
 */
export function groupAttemptsByQuestion(
  attempts: AttemptEvent[],
): QuestionGroup[] {
  const groups = new Map<string, QuestionGroup>();
  for (const attempt of attempts) {
    let group = groups.get(attempt.questionId);
    if (!group) {
      group = {
        questionId: attempt.questionId,
        prompt: attempt.questionPrompt,
        expectedAnswers: attempt.expectedAnswers,
        correct: 0,
        wrong: 0,
        attempts: [],
      };
      groups.set(attempt.questionId, group);
    }
    if (attempt.isCorrect) group.correct += 1;
    else group.wrong += 1;
    group.attempts.push(attempt);
  }
  return [...groups.values()];
}
