import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import SessionSummaryScreen from '@/shared/ui-composite/Game/SessionSummaryScreen';

vi.mock('@/shared/hooks/generic/useAudio', () => ({
  useClick: () => ({ playClick: vi.fn() }),
}));

function renderSummary() {
  const onBackToSelection = vi.fn();
  const onNewSession = vi.fn();
  render(
    <SessionSummaryScreen
      correct={2}
      wrong={1}
      bestStreak={2}
      stars={1}
      totalTimeMs={1500}
      onBackToSelection={onBackToSelection}
      onNewSession={onNewSession}
    />,
  );
  return { onBackToSelection, onNewSession };
}

function pressEnter(target: Element) {
  return fireEvent.keyDown(target, { key: 'Enter' });
}

describe('classic session summary shortcuts', () => {
  it('leaves Enter to the focused action button', () => {
    const { onBackToSelection, onNewSession } = renderSummary();
    const [menu, newSession] = screen.getAllByRole('button');

    for (const button of [menu, newSession]) {
      button.focus();
      expect(pressEnter(button)).toBe(true);
    }

    expect(onBackToSelection).not.toHaveBeenCalled();
    expect(onNewSession).not.toHaveBeenCalled();
  });

  it('keeps Enter and Escape shortcuts outside the buttons', () => {
    const { onBackToSelection, onNewSession } = renderSummary();

    expect(pressEnter(document.body)).toBe(false);
    expect(onNewSession).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(onBackToSelection).toHaveBeenCalledTimes(1);
  });
});
