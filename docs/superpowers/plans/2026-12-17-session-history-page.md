# Session History Page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a fourth "History" tab to `/progress` that surfaces the already-recorded session log (`kanadojo-session-history-v1` in localforage) as a browsable, filterable list with per-session attempt details.

**Architecture:** A new read helper in `shared/utils/sessionHistory.ts`, a `useSessionHistory` hook, pure view helpers in `features/Progress/lib/sessionHistoryView.ts`, and a small component set under `features/Progress/components/history/`, wired into the existing `ProgressTabs` (`?tab=history`). Read-only - no changes to the write path.

**Tech Stack:** Next.js 16 (App Router), React 19, TypeScript strict, Tailwind CSS 4, localforage, Radix Accordion (`@/shared/ui/components/accordion`), Vitest + jsdom + fast-check 4.3, @testing-library/react.

**Spec:** `docs/superpowers/specs/2026-12-17-session-history-page-design.md`

## Global Constraints

- TypeScript strict; imports use the `@/...` alias; no cross-feature internal imports.
- Client-only data: load history after mount (effect), never during SSR - no session data in server HTML.
- English-only UI copy (matches the rest of the Progress page).
- Never run `npm run build`. Verify with `npm run check` and `npm run test` (note: repo-wide `tsc` currently fails on pre-existing `ng-elemental/` errors - scope checks to the files you touch, e.g. `npx tsc --noEmit` output filtered for your paths, `npx eslint <paths>`).
- Windows PowerShell: chain commands with `;`, not `&&`.
- Conventional commits: `type(scope): desc`.
- Property tests use fast-check (`import * as fc from 'fast-check'`) and live in `__tests__` as `*.property.test.ts`; component/hook tests are `*.test.ts(x)`.
- Branch: `feat/session-history-tab`, created from an up-to-date `main`.

## Review Focus

1. **Corrupt or partially-written store** (dangling ids in `sessionOrder`, wrong `version`) - must degrade to an empty list, never crash the Progress page.
2. **Storage read failure** (IndexedDB blocked/denied) - must show the error state with Retry, not "No sessions yet".
3. **Very large history** (hundreds of sessions, thousands of attempts) - the list must stay responsive; attempt detail must only render for expanded rows.
4. **Empty attempts / zero questions** - no `NaN`, `0%` not `NaN%`, and a clear empty message in the detail.
5. **Unicode and long text** (Japanese prompts, 200-char answers) - rendered intact without breaking layout assumptions in tests.

---

### Task 1: Read API - `getAllSessions()`

**Files:**

- Modify: `shared/utils/sessionHistory.ts`
- Test: `shared/utils/__tests__/sessionHistory.test.ts` (create)

**Interfaces:**

- Consumes: `SessionRecord`, `STORAGE_KEY` (`kanadojo-session-history-v1`), the `SessionHistoryStore` shape - all in the same file.
- Produces: `export async function getAllSessions(): Promise<SessionRecord[]>` - used by Task 5's hook.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';
import localforage from 'localforage';
import { getAllSessions } from '../sessionHistory';

vi.mock('localforage', () => ({
  default: { getItem: vi.fn(), setItem: vi.fn() },
}));

const record = (id: string) => ({ id }) as never;

describe('getAllSessions', () => {
  beforeEach(() => vi.mocked(localforage.getItem).mockReset());

  it('returns sessions in sessionOrder order, dropping dangling ids', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue({
      version: 1,
      sessionOrder: ['b', 'a', 'missing'],
      sessionsById: { a: record('a'), b: record('b') },
    } as never);
    const sessions = await getAllSessions();
    expect(sessions.map(s => s.id)).toEqual(['b', 'a']);
  });

  it('returns [] when the store is absent or has an unknown version', async () => {
    vi.mocked(localforage.getItem).mockResolvedValue(null);
    expect(await getAllSessions()).toEqual([]);
    vi.mocked(localforage.getItem).mockResolvedValue({ version: 99 } as never);
    expect(await getAllSessions()).toEqual([]);
  });

  it('propagates storage read errors', async () => {
    vi.mocked(localforage.getItem).mockRejectedValue(new Error('blocked'));
    await expect(getAllSessions()).rejects.toThrow('blocked');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run shared/utils/__tests__/sessionHistory.test.ts`
Expected: FAIL - `getAllSessions` is not exported.

- [ ] **Step 3: Implement `getAllSessions()`**

In `shared/utils/sessionHistory.ts`, after `finalizeSession`. Do NOT reuse `loadStore` (it swallows errors): read `localforage.getItem<SessionHistoryStore>(STORAGE_KEY)` directly; if the value is falsy or `version !== 1` return `[]`; otherwise map `sessionOrder` to `sessionsById[id]` and filter out missing records. Let read errors propagate.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run shared/utils/__tests__/sessionHistory.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```powershell
git add shared/utils/sessionHistory.ts shared/utils/__tests__/sessionHistory.test.ts
git commit -m "feat(session-history): add getAllSessions read API"
```

---

### Task 2: Filtering - `filterSessions()`

**Files:**

- Create: `features/Progress/lib/sessionHistoryView.ts`
- Test: `features/Progress/__tests__/sessionHistoryView.property.test.ts` (create)

**Interfaces:**

- Consumes: `DojoType` from `@/shared/utils/sessionHistory`.
- Produces (used by Tasks 7-8):

```ts
export type DojoFilter = 'all' | DojoType;
export type DateRangeFilter = 'all' | 'today' | '7d' | '30d';
export interface SessionFilterState {
  dojo: DojoFilter;
  dateRange: DateRangeFilter;
}
export function filterSessions<
  T extends { dojoType: DojoType; endedAt: number },
>(sessions: T[], filters: SessionFilterState, now?: number): T[];
```

Date semantics: `today` = since local midnight of `now`; `7d`/`30d` = rolling `now - N*24h`. `now` defaults to `Date.now()`. Order is always preserved.

- [ ] **Step 1: Write the failing property test**

```ts
import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import { filterSessions } from '../lib/sessionHistoryView';

const NOW = new Date(2026, 5, 15, 12, 0, 0).getTime();
const DAY = 24 * 60 * 60 * 1000;

const sessionArb = fc.record({
  id: fc.uuid(),
  dojoType: fc.constantFrom(
    'kana' as const,
    'kanji' as const,
    'vocabulary' as const,
  ),
  endedAt: fc.integer({ min: NOW - 90 * DAY, max: NOW + DAY }),
});

describe('filterSessions', () => {
  it('is a subset preserving order', () => {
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

  it('bounds endedAt by the date range', () => {
    fc.assert(
      fc.property(fc.array(sessionArb), sessions => {
        for (const range of ['today', '7d', '30d'] as const) {
          const out = filterSessions(
            sessions,
            { dojo: 'all', dateRange: range },
            NOW,
          );
          expect(out.every(s => s.endedAt <= NOW)).toBe(true);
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
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: FAIL - module `../lib/sessionHistoryView` not found.

- [ ] **Step 3: Implement `filterSessions` and the filter types**

Create `features/Progress/lib/sessionHistoryView.ts` with the types and function above. Compute the cutoff per range (`today`: `new Date(now).setHours(0,0,0,0)`; `7d`/`30d`: `now - N * 86_400_000`) and keep sessions with `endedAt >= cutoff` (and `<= now` for the bounded test above - pin this: future timestamps are excluded).

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/lib/sessionHistoryView.ts features/Progress/__tests__/sessionHistoryView.property.test.ts
git commit -m "feat(progress): add session history filtering helpers"
```

---

### Task 3: Formatting helpers

**Files:**

- Modify: `features/Progress/lib/sessionHistoryView.ts`
- Test: `features/Progress/__tests__/sessionHistoryView.property.test.ts` (same file)

**Interfaces:**

- Produces (used by Tasks 6-8):

```ts
export function formatDuration(ms: number): string; // '0s' | '45s' | '3m 12s' | '1h 4m'
export function formatPercent(fraction: number): string; // 0.7342 -> '73%'
export function accuracyPercent(correct: number, wrong: number): number; // rounded 0-100, 0 when total is 0
```

- [ ] **Step 1: Write the failing tests** (append to the property test file)

```ts
import {
  formatDuration,
  formatPercent,
  accuracyPercent,
} from '../lib/sessionHistoryView';

describe('formatting', () => {
  it('formatDuration handles 0, sub-minute, minutes and hours', () => {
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: FAIL - `formatDuration` is not exported.

- [ ] **Step 3: Implement the three helpers**

`formatDuration`: clamp negatives to 0; `< 60s` → `Ns`; `< 60m` → `Mm Ss`; else `Hh Mm`. `formatPercent`: `Math.round(Math.min(1, Math.max(0, fraction)) * 100)` + `'%'`. `accuracyPercent`: `total === 0 ? 0 : Math.round((correct / total) * 100)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/lib/sessionHistoryView.ts features/Progress/__tests__/sessionHistoryView.property.test.ts
git commit -m "feat(progress): add session history formatting helpers"
```

---

### Task 4: Grouping - `groupAttemptsByQuestion()`

**Files:**

- Modify: `features/Progress/lib/sessionHistoryView.ts`
- Test: `features/Progress/__tests__/sessionHistoryView.property.test.ts`

**Interfaces:**

- Consumes: `AttemptEvent` from `@/shared/utils/sessionHistory`.
- Produces (used by Task 6):

```ts
export interface QuestionGroup {
  questionId: string;
  prompt: string;
  expectedAnswers: string[];
  correct: number;
  wrong: number;
  attempts: AttemptEvent[];
}
export function groupAttemptsByQuestion(
  attempts: AttemptEvent[],
): QuestionGroup[];
```

First-seen order of `questionId` is preserved; `prompt`/`expectedAnswers` come from the first attempt of that question.

- [ ] **Step 1: Write the failing test**

```ts
import { groupAttemptsByQuestion } from '../lib/sessionHistoryView';
import type { AttemptEvent } from '@/shared/utils/sessionHistory';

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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: FAIL - `groupAttemptsByQuestion` is not exported.

- [ ] **Step 3: Implement it**

Use a `Map<string, QuestionGroup>` keyed by `questionId`; initialize from the first attempt; increment `correct`/`wrong` per `isCorrect`; push every attempt into `attempts`; return `[...map.values()]`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/sessionHistoryView.property.test.ts`
Expected: PASS (9 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/lib/sessionHistoryView.ts features/Progress/__tests__/sessionHistoryView.property.test.ts
git commit -m "feat(progress): group session attempts by question"
```

---

### Task 5: `useSessionHistory` hook

**Files:**

- Create: `features/Progress/hooks/useSessionHistory.ts`
- Test: `features/Progress/__tests__/useSessionHistory.test.ts` (create)

**Interfaces:**

- Consumes: `getAllSessions()` from `@/shared/utils/sessionHistory` (Task 1).
- Produces (used by Task 8):

```ts
export interface UseSessionHistoryResult {
  sessions: SessionRecord[];
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}
export function useSessionHistory(): UseSessionHistoryResult;
```

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { getAllSessions } from '@/shared/utils/sessionHistory';
import { useSessionHistory } from '../hooks/useSessionHistory';

vi.mock('@/shared/utils/sessionHistory', () => ({ getAllSessions: vi.fn() }));

describe('useSessionHistory', () => {
  beforeEach(() => vi.mocked(getAllSessions).mockReset());

  it('loads sessions and clears loading', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([{ id: 'a' } as never]);
    const { result } = renderHook(() => useSessionHistory());
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.sessions).toHaveLength(1);
    expect(result.current.error).toBeNull();
  });

  it('sets an error message on failure', async () => {
    vi.mocked(getAllSessions).mockRejectedValue(new Error('blocked'));
    const { result } = renderHook(() => useSessionHistory());
    await waitFor(() => expect(result.current.error).toBe('blocked'));
    expect(result.current.sessions).toEqual([]);
  });

  it('reload refetches', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([]);
    const { result } = renderHook(() => useSessionHistory());
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    await act(() => result.current.reload());
    expect(getAllSessions).toHaveBeenCalledTimes(2);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/useSessionHistory.test.ts`
Expected: FAIL - module `../hooks/useSessionHistory` not found.

- [ ] **Step 3: Implement the hook**

`'use client'`; `useState` for sessions/loading/error; a `load` callback (`useCallback`) that sets loading, clears error, awaits `getAllSessions()`, and on catch stores `err instanceof Error ? err.message : 'Failed to load session history'`; `useEffect` calls it on mount with an `ignore` flag for unmount; expose `reload: load`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/useSessionHistory.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/hooks/useSessionHistory.ts features/Progress/__tests__/useSessionHistory.test.ts
git commit -m "feat(progress): add useSessionHistory hook"
```

---

### Task 6: `SessionDetail` component

**Files:**

- Create: `features/Progress/components/history/SessionDetail.tsx`
- Test: `features/Progress/__tests__/SessionDetail.test.tsx` (create)

**Interfaces:**

- Consumes: `groupAttemptsByQuestion`, `accuracyPercent` (Tasks 4, 3); `SessionRecord` from `@/shared/utils/sessionHistory`.
- Produces (used by Task 7): `export default function SessionDetail({ session }: { session: SessionRecord })`.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SessionDetail from '../components/history/SessionDetail';
import type { SessionRecord } from '@/shared/utils/sessionHistory';

const attempt = (o: Record<string, unknown>) => ({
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

const base = {
  id: 's1',
  sessionType: 'classic',
  dojoType: 'kana',
  gameMode: 'classic',
  startedAt: 0,
  endedAt: 1000,
  durationMs: 1000,
  endedReason: 'completed',
  endedAbruptly: false,
  selectionContext: { selectedSets: [], selectedCount: 0, route: '/train' },
  summary: {
    correct: 1,
    wrong: 1,
    accuracy: 0.5,
    bestStreak: 1,
    stars: 0,
    totalAttempts: 2,
  },
  modePayload: {},
} as unknown as SessionRecord;

describe('SessionDetail', () => {
  it('shows grouped accuracy and every attempt', () => {
    const session = {
      ...base,
      attempts: [
        attempt({ questionId: 'q1', questionPrompt: 'あ', isCorrect: true }),
        attempt({
          idx: 1,
          questionId: 'q1',
          isCorrect: false,
          userAnswer: 'i',
        }),
        attempt({
          idx: 2,
          questionId: 'q2',
          questionPrompt: '猫',
          isCorrect: true,
        }),
      ] as never[],
    };
    render(<SessionDetail session={session} />);
    expect(screen.getByText('あ')).toBeTruthy();
    expect(screen.getByText('猫')).toBeTruthy();
    expect(screen.getByText(/1.*\/.*2|50%/)).toBeTruthy(); // q1: 1 correct of 2
    expect(screen.getByText('i')).toBeTruthy(); // wrong user answer is shown
  });

  it('handles a session with no attempts and shows unicode/long text intact', () => {
    const empty = { ...base, attempts: [] };
    const { unmount } = render(<SessionDetail session={empty} />);
    expect(screen.getByText(/no attempts/i)).toBeTruthy();
    unmount();
    const long = '継続は力なり'.repeat(30);
    render(
      <SessionDetail
        session={{
          ...base,
          attempts: [attempt({ questionPrompt: long })] as never[],
        }}
      />,
    );
    expect(screen.getByText(long)).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/SessionDetail.test.tsx`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement `SessionDetail`**

`'use client'`; group the attempts; render a compact per-question summary (prompt, `correct/total`, accuracy via `accuracyPercent`) and then the chronological attempt list (icon by `isCorrect`, prompt, `userAnswer`, expected answers when wrong, `timeTakenMs` via `formatDuration` when present). If `session.attempts.length === 0`, render "No attempts recorded for this session." Use `text-(--main-color)` / `text-(--secondary-color)` tokens and `break-words` for long text.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/SessionDetail.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/components/history/SessionDetail.tsx features/Progress/__tests__/SessionDetail.test.tsx
git commit -m "feat(progress): add session detail view"
```

---

### Task 7: `SessionCard` and `SessionFilters`

**Files:**

- Create: `features/Progress/components/history/SessionCard.tsx`
- Create: `features/Progress/components/history/SessionFilters.tsx`
- Test: `features/Progress/__tests__/SessionHistoryComponents.test.tsx` (create)

**Interfaces:**

- Consumes: `SessionDetail` (Task 6); `SessionFilterState`, `formatDuration`, `formatPercent` (Tasks 2-3); `AccordionItem`/`AccordionTrigger`/`AccordionContent` from `@/shared/ui/components/accordion`; `useClick` from `@/shared/hooks/generic/useAudio`.
- Produces (used by Task 8):

```ts
export default function SessionCard({ session }: { session: SessionRecord }); // renders one AccordionItem, value = session.id
export default function SessionFilters(props: {
  filters: SessionFilterState;
  onChange: (next: SessionFilterState) => void;
}): JSX.Element;
```

Both filter groups are chip buttons (dojo: All / Kana / Kanji / Vocabulary; date: All time / Today / 7 days / 30 days) - no Radix Select needed.

- [ ] **Step 1: Write the failing tests**

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Accordion } from '@/shared/ui/components/accordion';
import SessionCard from '../components/history/SessionCard';
import SessionFilters from '../components/history/SessionFilters';
import type { SessionRecord } from '@/shared/utils/sessionHistory';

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
    expect(screen.getByText(/kanji/i)).toBeTruthy();
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('3m 12s')).toBeTruthy();
    expect(screen.queryByText(/no attempts/i)).toBeNull(); // collapsed
    fireEvent.click(screen.getByRole('button'));
    expect(await screen.findByText(/no attempts/i)).toBeTruthy();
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
    expect(onChange).toHaveBeenLastCalledWith({ dojo: 'all', dateRange: '7d' });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/SessionHistoryComponents.test.tsx`
Expected: FAIL - modules not found.

- [ ] **Step 3: Implement `SessionCard` and `SessionFilters`**

`SessionCard`: `'use client'`; `AccordionItem value={session.id}`; trigger row shows dojo label (capitalized), mode, `formatSessionDate`-style date (inline `Intl.DateTimeFormat` is fine here or add a helper), `formatDuration(session.durationMs)` and `formatPercent(session.summary.accuracy)`; content renders `<SessionDetail session={session} />`. Radix unmounts content while collapsed, keeping huge histories cheap.
`SessionFilters`: `'use client'`; two chip rows; each chip calls `playClick()` then `onChange({ ...filters, dojo|dateRange: value })`; selected chip styled with `bg-(--main-color) text-(--background-color)`.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/SessionHistoryComponents.test.tsx`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/components/history/SessionCard.tsx features/Progress/components/history/SessionFilters.tsx features/Progress/__tests__/SessionHistoryComponents.test.tsx
git commit -m "feat(progress): add session history card and filters"
```

---

### Task 8: `SessionHistoryProgress` container

**Files:**

- Create: `features/Progress/components/history/SessionHistoryProgress.tsx`
- Create: `features/Progress/components/history/index.ts`
- Test: `features/Progress/__tests__/SessionHistoryProgress.test.tsx` (create)

**Interfaces:**

- Consumes: `useSessionHistory` (Task 5), `filterSessions` + `SessionFilterState` (Task 2), `SessionCard`/`SessionFilters` (Task 7), `Accordion` from `@/shared/ui/components/accordion`.
- Produces (used by Task 9): `export default function SessionHistoryProgress({ className }: { className?: string })` and a barrel `index.ts` exporting it.

- [ ] **Step 1: Write the failing test**

```tsx
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { getAllSessions } from '@/shared/utils/sessionHistory';
import SessionHistoryProgress from '../components/history/SessionHistoryProgress';

vi.mock('@/shared/utils/sessionHistory', () => ({ getAllSessions: vi.fn() }));

const mk = (id: string, dojoType: string) => ({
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
    accuracy: 1,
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
      .mockRejectedValueOnce(new Error('blocked'))
      .mockResolvedValue([]);
    render(<SessionHistoryProgress />);
    const retry = await screen.findByRole('button', { name: /retry/i });
    fireEvent.click(retry);
    expect(await screen.findByText(/no sessions/i)).toBeTruthy();
  });

  it('lists sessions and filters by dojo', async () => {
    vi.mocked(getAllSessions).mockResolvedValue([
      mk('a', 'kana'),
      mk('b', 'kanji'),
    ] as never);
    render(<SessionHistoryProgress />);
    expect(await screen.findByText(/kanji/i)).toBeTruthy();
    fireEvent.click(screen.getByText('Kana'));
    expect(screen.queryByText(/kanji/i)).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run features/Progress/__tests__/SessionHistoryProgress.test.tsx`
Expected: FAIL - module not found.

- [ ] **Step 3: Implement the container**

`'use client'`; hold `filters` state (`{ dojo: 'all', dateRange: 'all' }`); `const filtered = useMemo(() => filterSessions(sessions, filters), [sessions, filters])`. Render: header (title "Session History" + subtitle), `<SessionFilters />`, then one of: loading skeleton (pulse blocks), error state (message + Retry button calling `reload`), empty state ("No sessions yet - complete a training session to see it here."), or `<Accordion type="multiple">` of `<SessionCard />`. Create `index.ts` re-exporting the component.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run features/Progress/__tests__/SessionHistoryProgress.test.tsx`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```powershell
git add features/Progress/components/history/
git commit -m "feat(progress): add session history view container"
```

---

### Task 9: Wire into `ProgressTabs` and export from the feature

**Files:**

- Modify: `features/Progress/components/ProgressTabs.tsx`
- Modify: `features/Progress/index.ts`

**Interfaces:**

- Consumes: `SessionHistoryProgress` (Task 8).
- Produces: `/progress?tab=history` renders the History view; `History` tab appears in the tab bar.

- [ ] **Step 1: Wire it up** (no new test - existing tab behavior is covered by the container tests; verified manually below)

In `ProgressTabs.tsx`:

- `type ViewType = 'statistics' | 'streak' | 'achievements' | 'history';`
- import `History` from `lucide-react` and `SessionHistoryProgress` from `./history`
- add `{ value: 'history', label: 'History', icon: <History className='h-5 w-5' /> }` to `viewOptions`
- add `'history'` to the `?tab=` validation array
- render `{currentView === 'history' && <SessionHistoryProgress />}`

In `features/Progress/index.ts`, add under Components: `export { default as SessionHistoryProgress } from './components/history/SessionHistoryProgress';` and under Hooks: `export { useSessionHistory } from './hooks/useSessionHistory'; export type { UseSessionHistoryResult } from './hooks/useSessionHistory';`.

- [ ] **Step 2: Verify the whole feature**

Run: `npx vitest run features/Progress shared/utils/__tests__/sessionHistory.test.ts`
Expected: PASS. Known pre-existing failures (localforage in history-service property tests) may appear - confirm they fail identically on `main` before blaming this change.

Run: `npx eslint features/Progress shared/utils/sessionHistory.ts shared/utils/__tests__/sessionHistory.test.ts`
Expected: exit 0, no errors.

Run: `npx tsc --noEmit` and confirm no errors mention the files touched here (repo-wide `ng-elemental/` errors are pre-existing).

- [ ] **Step 3: Manual smoke (optional, if dev server available)**

`npm run dev`; open `/progress?tab=history`; verify tab switch, filters, expansion, and that the tab survives a page refresh via the URL param.

- [ ] **Step 4: Commit**

```powershell
git add features/Progress/components/ProgressTabs.tsx features/Progress/index.ts
git commit -m "feat(progress): add History tab to ProgressTabs"
```

---

## Plan Self-Review

- Spec coverage: read layer (Task 1), filtering (Task 2), formatting (Task 3), grouping (Task 4), hook (Task 5), detail (Task 6), card + filters (Task 7), container + states (Task 8), tab wiring + exports (Task 9). Non-goals (write path, charts, i18n) are not implemented by design.
- Review Focus items map to tests: corrupt store → Task 1; read failure → Tasks 5 and 8; large history → Task 7 (collapsed content unmounted); empty/zero → Tasks 3, 4, 6; unicode/long text → Task 6.
- Type consistency: `SessionFilterState` is produced in Task 2 and consumed in Tasks 7-8; `QuestionGroup` in Task 4 consumed in Task 6; `UseSessionHistoryResult` in Task 5 consumed in Task 8.
