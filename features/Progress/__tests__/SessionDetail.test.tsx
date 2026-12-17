import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SessionDetail from '../components/history/SessionDetail';
import type {
  AttemptEvent,
  SessionRecord,
} from '@/shared/utils/sessionHistory';

const attempt = (o: Partial<AttemptEvent>): AttemptEvent => ({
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
        attempt({ idx: 2, questionId: 'q2', questionPrompt: '猫', isCorrect: true }),
      ],
    };
    render(<SessionDetail session={session} />);
    expect(screen.getByText('あ')).toBeTruthy();
    expect(screen.getByText('猫')).toBeTruthy();
    expect(screen.getByText('50%')).toBeTruthy(); // q1: 1 correct of 2
    expect(screen.getByText('100%')).toBeTruthy(); // q2: 1 of 1
    expect(screen.getByText('i')).toBeTruthy(); // wrong user answer is shown
  });

  it('handles a session with no attempts and keeps long unicode text intact', () => {
    const { unmount } = render(
      <SessionDetail session={{ ...base, attempts: [] }} />,
    );
    expect(screen.getByText(/no attempts/i)).toBeTruthy();
    unmount();

    const long = '継続は力なり'.repeat(30);
    render(
      <SessionDetail
        session={{
          ...base,
          attempts: [attempt({ questionPrompt: long })],
        }}
      />,
    );
    expect(screen.getByText(long)).toBeTruthy();
  });
});
