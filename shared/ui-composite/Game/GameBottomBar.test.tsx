import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GameBottomBar } from '@/shared/ui-composite/Game/GameBottomBar';

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: vi.fn() }),
}));

vi.mock('@/features/Preferences', () => ({
  useThemePreferences: () => ({ isGlassMode: false }),
}));

describe('GameBottomBar feedback freezing', () => {
  it('keeps last checked feedback while transitioning through check state', () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <GameBottomBar
        state='correct'
        onAction={onAction}
        canCheck
        feedbackContent='answer-a'
      />,
    );

    expect(screen.getByText('answer-a', { selector: 'p span' })).toBeTruthy();

    rerender(
      <GameBottomBar
        state='check'
        onAction={onAction}
        canCheck
        feedbackContent='answer-b'
      />,
    );

    expect(screen.getByText('answer-a', { selector: 'p span' })).toBeTruthy();
    expect(screen.queryByText('answer-b')).toBeNull();

    rerender(
      <GameBottomBar
        state='correct'
        onAction={onAction}
        canCheck
        feedbackContent='answer-b'
      />,
    );

    expect(screen.getByText('answer-b', { selector: 'p span' })).toBeTruthy();
  });

  it('hides wrong feedback when clear signal changes', () => {
    const onAction = vi.fn();
    const { rerender } = render(
      <GameBottomBar
        state='wrong'
        onAction={onAction}
        canCheck
        feedbackContent='answer-a'
      />,
    );

    expect(
      screen.getByText('Wrong! Correct answer:', { selector: 'p span' }),
    ).toBeTruthy();
    expect(screen.getByText('answer-a', { selector: 'p span' })).toBeTruthy();

    rerender(
      <GameBottomBar
        state='wrong'
        onAction={onAction}
        canCheck
        feedbackContent='answer-a'
        clearWrongFeedbackSignal={1}
      />,
    );

    expect(screen.getByRole('status').textContent).toBe('');
    const visualAnswer = screen.getByText('answer-a', { selector: 'p span' });
    expect(visualAnswer.parentElement?.parentElement?.classList).toContain(
      'pointer-events-none',
    );

    rerender(
      <GameBottomBar
        state='wrong'
        onAction={onAction}
        canCheck
        feedbackContent='answer-a'
        clearWrongFeedbackSignal={1}
        wrongFeedbackSignal={1}
      />,
    );

    expect(
      screen.getByText('Wrong! Correct answer:', { selector: 'p span' }),
    ).toBeTruthy();
    expect(screen.getByText('answer-a', { selector: 'p span' })).toBeTruthy();
  });
});

describe('GameBottomBar accessible feedback', () => {
  it('keeps one live region mounted and announces only checked answers', () => {
    const onAction = vi.fn();
    const bottomBar = (
      state: 'check' | 'correct' | 'wrong',
      answer: string,
    ) => (
      <GameBottomBar
        state={state}
        onAction={onAction}
        canCheck
        feedbackContent={answer}
      />
    );
    const { rerender } = render(bottomBar('check', 'し'));
    const status = screen.getByRole('status');

    expect(status.getAttribute('aria-live')).toBe('polite');
    expect(status.textContent).toBe('');

    rerender(bottomBar('wrong', 'し'));
    expect(status.textContent).toBe('Wrong! Correct answer: し');

    rerender(bottomBar('correct', 'し'));
    expect(status.textContent).toBe('Nicely done! し');

    rerender(bottomBar('check', 'つ'));
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('');
  });
});
