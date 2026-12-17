# Session History Page - Design

**Issue:** [#30299](https://github.com/lingdojo/kana-dojo/issues/30299) - [FEATURE] Add a Session History page to the Progress dashboard
**Date:** 2026-12-17
**Status:** Draft - awaiting approval

## Intent and why

KanaDojo already records every training session in full - timestamps, every
attempt, per-character results, accuracy, duration and end reason - but a
learner can never see any of it. The Progress page shows lifetime totals and
mastery, not a temporal view. This feature exposes the recorded history so
learners can review past sessions, spot accuracy trends, find the sessions
where a character was missed, and check whether they actually finish their
runs or quit early.

The data pipeline already runs; this is a read-only UI on top of it. No new
data collection and no backend.

## Goals

- A fourth **History** tab on `/progress`, deep-linkable as `?tab=history`
  (same mechanism as the existing Stats / Streak / Achievements tabs).
- A reverse-chronological list of completed sessions. Each row shows date
  and time, dojo (Kana / Kanji / Vocabulary), mode (Classic / Blitz /
  Gauntlet), duration, overall accuracy and end reason (Completed / Failed /
  Quit / Navigation exit / Unload).
- A detail view per session, expanded inline (accordion): the chronological
  attempt log (prompt, your answer, expected answer(s), correct/incorrect,
  time taken) and accuracy grouped by question.
- Basic filtering: by dojo type and by date-range preset (All time / Today /
  Last 7 days / Last 30 days).
- Loading skeleton, empty state and error state consistent with existing
  Progress panels.

## Non-goals

- No backend, sync or cross-device history - localforage only.
- No editing, deleting or exporting sessions; no reset control (existing
  progress reset semantics are untouched).
- No charts or trend graphs (a natural follow-up, not v1).
- No translations of the new UI strings: the Progress page is currently
  English-only, so v1 stays English for consistency.
- Hardening the session-history write path: `appendAttempt` is
  fire-and-forget and each write is an unserialized whole-store
  read-modify-write, so concurrent attempts can be lost. Out of scope for
  this read-only PR; documented here and to be filed as a separate issue
  (suggested fix: a write queue in `shared/utils/sessionHistory.ts`).
- In-flight (unfinalized) sessions are not shown.
- No virtualization in v1; the detail view is only rendered when expanded.

## Constraints

- `localforage` is async and browser-only. History must load after mount
  (client effect), never during SSR - this keeps the page hydration-safe.
- The whole store is one localforage object (`kanadojo-session-history-v1`),
  so a single read returns all sessions; filtering happens in memory.
- Feature-based architecture: UI and view logic live in `features/Progress/`;
  storage details stay encapsulated in `shared/utils/sessionHistory.ts`.
- Verification uses `npm run check` and `npm run test` (never `npm run build`).
- Tests: Vitest + jsdom, property tests for pure helpers, following the
  existing `features/Progress/__tests__/*.property.test.ts` conventions.

## Approaches

1. **Fourth tab in `ProgressTabs` (chosen).** Fits the existing tab pattern,
   deep-linkable via `?tab=history`, full page width for list + detail.
2. A panel inside `StatsPage` - consistent with Gauntlet/Timed panels, but a
   panel is too cramped for per-attempt breakdowns.
3. A `/progress/history` sub-route - best standalone deep links, but it
   duplicates the tab machinery (page, metadata, breadcrumb) for no gain,
   since the tab already carries a URL param.

Rejected 2 and 3 for those reasons; the user picked 1.

## The design

### Data read layer

Add to `shared/utils/sessionHistory.ts` (keeps localforage encapsulated):

```ts
export async function getAllSessions(): Promise<SessionRecord[]>;
```

Reads the store, maps `sessionOrder` (already newest-first) to records and
silently drops ids whose record is missing. Contract:

- store absent or structurally invalid → `[]`
- storage read throws (e.g. IndexedDB blocked) → the error propagates

The games' write path keeps its existing silent fallback; only this new read
helper distinguishes "no history" from "couldn't read history", so the
History UI can show a real error state with a Retry action instead of
pretending the user has no sessions.

### Hook

`features/Progress/hooks/useSessionHistory.ts`:

```ts
export interface UseSessionHistoryResult {
  sessions: SessionRecord[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}
```

Loads once on mount via `getAllSessions`, guards against setting state after
unmount, exposes `reload`.

### Pure view helpers

`features/Progress/lib/sessionHistoryView.ts` (property-tested):

- `filterSessions(sessions, { dojo, dateRange })` - `dojo` is
  `'all' | DojoType`; `dateRange` is `'all' | 'today' | '7d' | '30d'`,
  computed against each session's `endedAt`.
- `groupAttemptsByQuestion(attempts)` - collapses attempts per `questionId`
  into `{ questionId, prompt, expectedAnswers, correct, wrong, attempts }`,
  preserving first-seen order.
- `formatDuration(ms)` - e.g. `45s`, `3m 12s`, `1h 4m`.
- `formatSessionDate(ts)` - locale-aware short date + time.
- `accuracyPercent(correct, wrong)` - rounded percentage, `0` when empty.

### Components

Under `features/Progress/components/history/`:

- `SessionHistoryProgress.tsx` - container: hook + filters + list + states.
- `SessionFilters.tsx` - dojo chips and date-range select, controlled.
- `SessionCard.tsx` - summary row; a button with `aria-expanded` toggles it.
- `SessionDetail.tsx` - rendered only when expanded: grouped accuracy
  summary, then the chronological attempt timeline.

### Wiring

- `ProgressTabs.tsx`: `ViewType` gains `'history'`; tab list gains a History
  entry (lucide `History` icon); the `?tab=` validation array includes
  `'history'`; `currentView === 'history'` renders `SessionHistoryProgress`.

### Accuracy sourcing (review call)

- The session row headline numbers (accuracy, correct/wrong) come from
  `SessionRecord.summary` - the recorded source of truth.
- The detail breakdown is derived from `attempts` (grouped per question).
  If they disagree (e.g. an append was lost), the row stays authoritative;
  no reconciliation UI in v1.

### Testing plan

- `sessionHistoryView.property.test.ts` - filter is a subset and preserves
  order; date-range boundaries; grouping preserves total attempt count and
  correct/wrong sums; duration formatting edge cases (0, negative clamped).
- `useSessionHistory.test.ts` - mocked `getAllSessions`: success, empty,
  rejection sets `error`, `reload` refetches.

## Left to the builder

- Exact Tailwind styling; follow the existing panel visual language
  (`--card-color`, `--main-color`, rounded-3xl, motion).
- Whether an initial cap on rendered sessions is needed for very long
  histories (decide during implementation if lists get slow).
- Empty/error copy wording.
